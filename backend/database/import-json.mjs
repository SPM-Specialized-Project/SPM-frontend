import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { models, issueCollections, foreignKeys, keyOf } from '../repositories/model.mjs';
import { repository, unitOfWork } from '../repositories/index.mjs';
import { closeDatabase } from '../repositories/postgres.mjs';
import { APPROVED_PROBLEM_TYPES } from '../issue-detection.mjs';

async function optionalJson(file, fallback) {
  try { return JSON.parse(await readFile(file, 'utf8')); }
  catch (error) { if (error.code !== 'ENOENT') throw error; return fallback; }
}
export async function loadLegacyDirectory(directory) {
  const data = {};
  for (const [name, model] of Object.entries(models)) {
    if (!model.file || name === 'authSessions') continue;
    data[name] = await optionalJson(path.join(directory, model.file), []);
    if (!Array.isArray(data[name])) throw new Error(`Expected an array: ${model.file}`);
  }
  const issueState = await optionalJson(path.join(directory, 'codepulse-issue-detection.json'), {});
  for (const name of issueCollections) {
    data[name] = issueState[name] ?? (name === 'problemTypes' ? APPROVED_PROBLEM_TYPES : []);
    if (!Array.isArray(data[name])) throw new Error(`Invalid issue collection: ${name}`);
  }
  // Invalidate expired tokens, persist only hashes of the remaining bearer tokens.
  const sessions = await optionalJson(path.join(directory, 'codepulse-auth-sessions.json'), {});
  data.authSessions = Object.entries(sessions).filter(([, session]) => session.expiresAt > Date.now()).map(([token, session]) => ({
    id: createHash('sha256').update(token).digest('hex'), ...session,
  }));
  data.studentSubmissions = [];
  data.backupArtifacts = [];
  for (const [subdirectory, target] of [['codepulse-student-submissions', 'studentSubmissions'], ['backups', 'backupArtifacts']]) {
    const folder = path.join(directory, subdirectory);
    let entries;
    try { entries = await readdir(folder, { withFileTypes: true }); } catch (error) { if (error.code === 'ENOENT') continue; throw error; }
    for (const entry of entries.filter((item) => item.isFile() && item.name.endsWith('.json')).sort((a, b) => a.name.localeCompare(b.name))) {
      const file = path.join(folder, entry.name);
      if (target === 'studentSubmissions') {
        const records = await optionalJson(file, []);
        if (!Array.isArray(records)) throw new Error(`Invalid ledger ${entry.name}`);
        data[target].push(...records.map((record) => ({ ...record, accountKey: entry.name.slice(0, -5) })));
      } else data[target].push({ id: entry.name, filename: entry.name, content: await readFile(file, 'utf8') });
    }
  }
  return data;
}
export function validateImport(data) {
  const errors = [];
  for (const [name, records] of Object.entries(data)) {
    const keys = new Set();
    for (const record of records) {
      try { const key = keyOf(name, record); if (keys.has(key)) errors.push(`${name}: duplicate identity ${key}`); keys.add(key); }
      catch (error) { errors.push(error.message); }
    }
  }
  for (const [from, field, to] of foreignKeys) {
    const ids = new Set((data[to] ?? []).map((record) => keyOf(to, record)));
    for (const record of data[from] ?? []) if (record[field] != null && !ids.has(String(record[field]))) errors.push(`${from}.${field}: ${record[field]} has no ${to} parent (${record.id})`);
  }
  for (const backup of data.backups ?? []) {
    const artifact = data.backupArtifacts?.find((item) => item.filename === backup.filename);
    if (!artifact || createHash('sha256').update(artifact.content).digest('hex') !== backup.sha256Hash) errors.push(`Backup missing or checksum mismatch: ${backup.id}`);
  }
  return errors;
}

// Older JSON deployments allowed a draft assignment to be deleted while its
// already-published versions remained as immutable history. PostgreSQL keeps
// the assignment/version relationship, so restore an archived tombstone parent
// in the import snapshot instead of discarding that history or re-publishing it.
export function repairLegacyAssignmentParents(data) {
  if (!Array.isArray(data.assignments) || !Array.isArray(data.assignmentVersions)) return [];

  const assignmentIds = new Set(data.assignments.map((item) => String(item.id)));
  const classroomIds = new Set((data.classrooms ?? []).map((item) => String(item.id)));
  const versionsByAssignment = new Map();
  for (const version of data.assignmentVersions) {
    if (version.assignmentId == null || version.assignmentId === '') continue;
    const assignmentId = String(version.assignmentId);
    if (assignmentIds.has(assignmentId)) continue;
    const versions = versionsByAssignment.get(assignmentId) ?? [];
    versions.push(version);
    versionsByAssignment.set(assignmentId, versions);
  }

  const recovered = [];
  for (const [assignmentId, versions] of [...versionsByAssignment.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    const sourceClassrooms = [...new Set(versions.map((item) => item.classroomId).filter((value) => value != null && value !== '').map(String))];
    if (sourceClassrooms.length !== 1 || !classroomIds.has(sourceClassrooms[0])) continue;

    const ordered = [...versions].sort((left, right) => {
      const versionOrder = (Number(right.version) || 0) - (Number(left.version) || 0);
      if (versionOrder) return versionOrder;
      const leftDate = String(left.publishedAt ?? left.updatedAt ?? left.createdAt ?? '');
      const rightDate = String(right.publishedAt ?? right.updatedAt ?? right.createdAt ?? '');
      return rightDate.localeCompare(leftDate) || String(left.id ?? '').localeCompare(String(right.id ?? ''));
    });
    const latest = ordered[0];
    const parent = {
      id: assignmentId,
      classroomId: sourceClassrooms[0],
      title: typeof latest.title === 'string' && latest.title.trim() ? latest.title : `Archived assignment ${assignmentId}`,
      status: 'ARCHIVED',
      legacyDeleted: true,
      legacyRecovery: {
        reason: 'assignment-parent-missing-with-retained-versions',
        versionIds: ordered.map((item) => item.id).filter((id) => id != null).map(String),
      },
    };
    const runtime = latest.runtime ?? latest.language;
    if (typeof runtime === 'string' && runtime) parent.runtime = runtime;
    const createdAt = latest.createdAt ?? latest.publishedAt;
    if (typeof createdAt === 'string' && createdAt) parent.createdAt = createdAt;
    const updatedAt = latest.updatedAt ?? latest.publishedAt;
    if (typeof updatedAt === 'string' && updatedAt) parent.updatedAt = updatedAt;

    data.assignments.push(parent);
    assignmentIds.add(assignmentId);
    recovered.push(parent);
  }
  return recovered;
}

export async function importLegacy(data) {
  const repairedAssignments = repairLegacyAssignmentParents(data);
  const errors = validateImport(data);
  if (errors.length) throw new Error(`Import rejected:\n${errors.join('\n')}`);
  const digest = createHash('sha256').update(JSON.stringify(data)).digest('hex');
  return unitOfWork(async (client) => {
    const marker = `json-import-${digest}`;
    if ((await client.query('SELECT 1 FROM spm.schema_migrations WHERE version=$1', [marker])).rowCount) return { alreadyImported: true, digest, repairedAssignments };
    for (const name of Object.keys(models)) {
      if ((await repository(name).read()).length) throw new Error(`Target is not empty (${name}); import into a fresh database.`);
    }
    for (const [name, records] of Object.entries(data)) await repository(name).write(records);
    for (const [name, records] of Object.entries(data)) {
      const actual = await repository(name).read();
      if (JSON.stringify(actual) !== JSON.stringify(records)) {
        // Column ordering is irrelevant; compare the complete values recursively.
        const { isDeepStrictEqual } = await import('node:util');
        if (!isDeepStrictEqual(actual, records)) throw new Error(`Round-trip verification failed: ${name}`);
      }
    }
    await client.query('INSERT INTO spm.schema_migrations(version) VALUES ($1)', [marker]);
    return { alreadyImported: false, digest, repairedAssignments };
  });
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    const directory = process.argv[2];
    if (!directory) throw new Error('Usage: node database/import-json.mjs <data-directory> [--apply]');
    const data = await loadLegacyDirectory(path.resolve(directory));
    const repairedAssignments = repairLegacyAssignmentParents(data);
    const errors = validateImport(data);
    console.log(JSON.stringify({ counts: Object.fromEntries(Object.entries(data).map(([key, rows]) => [key, rows.length])), repairedAssignments, errors }, null, 2));
    if (errors.length) process.exitCode = 1;
    else if (process.argv.includes('--apply')) console.log(await importLegacy(data));
    else console.log('Preflight only. Use --apply after reviewing the report.');
  } finally { await closeDatabase(); }
}
