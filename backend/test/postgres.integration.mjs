import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import http from 'node:http';
import { test } from 'node:test';
import { models } from '../repositories/model.mjs';
import { schemaSql } from '../database/schema-sql.mjs';
import { demoData } from '../database/demo-data.mjs';
import { validateImport, importLegacy } from '../database/import-json.mjs';
import { repository, unitOfWork, withRepositoryRequest, readRecords, saveRecords } from '../repositories/index.mjs';
import { databasePool, closeDatabase } from '../repositories/postgres.mjs';
import { handleRequest } from '../routes.mjs';
import { createSession, getSessionUser } from '../auth.mjs';
import { createSemesterBackup, restoreSemesterBackup } from '../backups.mjs';
import { createIssueDetectionService } from '../issue-detection.mjs';
import { createGradingQueue } from '../grading.mjs';
import { recordAuditLog } from '../admin-operations.mjs';
import { currentTerms } from './support/academic-terms.mjs';

const enabled = Boolean(process.env.DATABASE_URL) && process.env.SPM_DATABASE_TEST === 'true';
test('PostgreSQL repositories: migration, import, concurrency, API, rollback and recovery', { skip: !enabled }, async (t) => {
  const pool = databasePool();
  const clear = () => pool.query(`TRUNCATE ${Object.keys(models).map((name) => `spm."${name.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`)}"`).join(',')} CASCADE`);
  t.after(async () => { await closeDatabase(); });
  await clear();
  await pool.query("DELETE FROM spm.schema_migrations WHERE version LIKE 'json-import-%'");
  await t.test('checked-in SQL matches the entity contract and import round-trips every collection', async () => {
    assert.equal(await readFile(new URL('../database/migrations/001-relational-repositories.sql', import.meta.url), 'utf8'), schemaSql());
    const data = demoData();
    data.terms = currentTerms().slice(0, 1);
    data.backupArtifacts.push({ id: 'roundtrip', filename: 'roundtrip', content: 'not a data source' });
    const invalid = structuredClone(data); invalid.assignments[0].classroomId = 'missing';
    assert.ok(validateImport(invalid).length);
    await assert.rejects(importLegacy(invalid), /Import rejected/);
    await importLegacy(data);
    for (const [name, records] of Object.entries(data)) assert.deepEqual(await repository(name).read(), records, name);
    assert.equal((await importLegacy(data)).alreadyImported, true);
  });
  await t.test('concurrent autosaves have one winner; rollback is atomic and stale saves fail', async () => {
    const save = () => repository('workspaces').mutate((records) => {
      const workspace = records.find((item) => item.id === 'workspace-1');
      if (workspace.revision !== 0) throw Object.assign(new Error('REVISION_CONFLICT'), { status: 409 });
      workspace.revision++; workspace.sourceCode = 'saved';
    });
    const results = await Promise.allSettled([save(), save()]);
    assert.equal(results.filter((item) => item.status === 'fulfilled').length, 1);
    await assert.rejects(unitOfWork(async () => { await repository('terms').write([]); }), /foreign key/i);
    assert.equal((await repository('terms').read()).length, 1);
    await withRepositoryRequest(async () => {
      const rows = await readRecords('codepulse-workspaces.json');
      await repository('workspaces').mutate((records) => { records[0].revision++; });
      await assert.rejects(saveRecords('codepulse-workspaces.json', rows), { code: 'REPOSITORY_CONFLICT' });
    });
  });
  await t.test('sessions persist across connection-pool restart and store no bearer token', async () => {
    const user = { email: 'student@gmail.com', role: 'student' };
    const token = await createSession(user);
    assert.ok(!(JSON.stringify(await repository('authSessions').read())).includes(token));
    await closeDatabase();
    assert.deepEqual(await getSessionUser({ headers: { authorization: `Bearer ${token}` } }, [user]), user);
  });
  await t.test('HTTP login and workspace save persist through PostgreSQL', async () => {
    const server = http.createServer((req, res) => handleRequest(req, res).catch((error) => { res.writeHead(error.status ?? 500, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ message: error.message })); }));
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    try {
      const base = `http://127.0.0.1:${server.address().port}/api`;
      const response = await fetch(`${base}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'student@gmail.com', password: 'student123' }) });
      assert.equal(response.status, 200);
      const { accessToken } = await response.json();
      const workspace = (await repository('workspaces').read())[0];
      const saved = await fetch(`${base}/codepulse/workspaces/workspace-1`, { method: 'PATCH', headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ sourceCode: 'print("db")', baseRevision: workspace.revision }) });
      assert.equal(saved.status, 200, await saved.text());
      assert.equal((await repository('workspaces').read())[0].sourceCode, 'print("db")');
    } finally { await new Promise((resolve) => server.close(resolve)); }
  });
  await t.test('backup artifact and restore use database repositories', async () => {
    const backup = await createSemesterBackup({ termId: 'term-2026-1' });
    assert.ok(await repository('backupArtifacts').findById(backup.filename));
    await repository('workspaces').mutate((records) => { records[0].sourceCode = 'after backup'; });
    await restoreSemesterBackup(backup.id);
    assert.equal((await repository('workspaces').read())[0].sourceCode, 'print("db")');
    const concurrent = await Promise.all([
      createSemesterBackup({ termId: 'term-2026-1' }),
      recordAuditLog({ action: 'CONCURRENT_BACKUP_CHECK', target: 'database' }),
    ]);
    assert.ok(concurrent[0].id);
    assert.ok((await repository('auditLogs').read()).some((item) => item.action === 'CONCURRENT_BACKUP_CHECK'));
  });
  await t.test('issue aggregate is normalized and FK changes commit together', async () => {
    const service = createIssueDetectionService({ file: 'unused.json', evaluate: async (input) => ({ findings: [{ problemTypeId: 'BOUNDARY_FAILURE', rationale: 'Evidence-backed boundary failure in this test snapshot.', evidence: [{ kind: 'CODE', snapshotId: input.snapshot.id, lineStart: 1, lineEnd: 1, excerpt: 'while True: pass' }] }] }),
      resolveSnapshot: async (id) => ({ id, sourceCode: 'while True: pass', hash: id, revision: 1 }) });
    await service.initialize();
    assert.equal((await repository('problemTypes').read()).length, 3);
    await assert.rejects(repository('groupMembers').upsert({ id: 'invalid', caseId: 'missing', groupId: 'missing' }), /foreign key/i);
    assert.equal((await repository('groupMembers').read()).length, 0);
    for (const student of ['a', 'b']) {
      await service.trigger({ workspace: { id: `db-workspace-${student}`, classroomId: 'class-1', termId: 'term-2026-1', labId: 'db-lab', labAssignmentId: 'db-lab-assignment', assignmentId: 'problem-1', ownerEmail: `${student}@example.test` },
        snapshot: { id: `db-snapshot-${student}`, hash: student, revision: 1 }, assignmentVersion: { id: 'problem-1-v1', assignmentId: 'problem-1' }, milestone: 'RUN',
        executionId: `db-run-${student}`, execution: { id: `db-run-${student}`, state: 'FINISHED', status: 'COMPLETED_WITH_FAILURES', results: [{ testCaseId: 'case-1', passed: false, status: 'WRONG_ANSWER' }] }, sourceCode: 'while True: pass' });
    }
    for (let attempt = 0; attempt < 100; attempt++) {
      const rows = (await service.listAssessments('class-1')).filter((row) => row.workspaceId.startsWith('db-workspace-'));
      if (rows.length === 2 && rows.every((row) => row.state === 'EVALUATED')) break;
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    const groups = await service.listIssueGroups('class-1');
    assert.equal(groups.length, 1);
    const group = await service.getIssueGroup(groups[0].id);
    assert.equal(group.members.length, 2);
    await service.markNotificationRead(group.id, ['class-1'], 'lecturer@gmail.com', group.members.map((member) => member.membershipId));
    assert.equal((await service.listNotifications(['class-1'], 'lecturer@gmail.com')).find((item) => item.id === group.id).isRead, true);
    assert.equal((await databasePool().query('SELECT count(*)::int AS count FROM spm.evidence_references')).rows[0].count, 2);
    await service.purgeClassrooms(['class-1']);
    assert.equal((await repository('caseEvidence').read()).length, 0);
    assert.equal((await repository('issueCases').read()).length, 0);
  });
  await t.test('grading persists jobs and judgments, then replays accepted completion on recovery', async () => {
    const jobs = repository('gradingJobs'), judgments = repository('judgments'), submissions = repository('submissions');
    await submissions.upsert({ id: 'db-submission', kind: 'CODE_SUBMISSION', workspaceId: 'workspace-1', classroomId: 'class-1', assignmentVersionId: 'problem-1-v1', sourceCode: 'print(input())', student: { email: 'student@gmail.com' }, acceptedAt: new Date().toISOString() });
    let completed = 0;
    const options = { readJobs: () => jobs.read(), mutateJobs: (callback) => jobs.mutate(callback), readJudgments: () => judgments.read(), mutateJudgments: (callback) => judgments.mutate(callback), readSubmissions: () => submissions.read(), mutateSubmissions: (callback) => submissions.mutate(callback), loadAssignmentVersion: async () => ({ id: 'problem-1-v1' }),
      evaluator: async () => ({ verdict: 'ACCEPTED', score: 10, passedCount: 1, totalCount: 1, testResults: [{ testCaseId: 'hidden-1', passed: true, hidden: true }] }), onCompleted: async () => { completed++; } };
    const queue = createGradingQueue(options);
    await queue.enqueue('db-submission');
    await queue.drainSubmissions(['db-submission']);
    assert.equal((await jobs.read())[0].state, 'COMPLETED');
    assert.equal((await judgments.read())[0].verdict, 'ACCEPTED');
    await createGradingQueue({ ...options, concurrency: 0 }).initialize();
    assert.ok(completed >= 1);
    assert.equal((await databasePool().query('SELECT count(*)::int AS count FROM spm.judgment_results')).rows[0].count, 1);
  });
});
