import { readdir } from 'node:fs/promises';
import { databasePool, closeDatabase } from '../repositories/postgres.mjs';
import { loadLegacyDirectory, importLegacy } from './import-json.mjs';
import { demoData } from './demo-data.mjs';

try {
  const marker = await databasePool().query("SELECT 1 FROM spm.schema_migrations WHERE version LIKE 'json-import-%'");
  if (marker.rowCount) console.log('Application database already initialized; JSON import skipped.');
  else {
    const directory = process.argv[2];
    if (!directory) throw new Error('A quiesced migration snapshot directory is required.');
    const policy = process.env.DATABASE_BOOTSTRAP_POLICY || 'legacy-or-empty';
    if (!['legacy-or-empty', 'demo-if-empty'].includes(policy)) throw new Error('Invalid DATABASE_BOOTSTRAP_POLICY.');
    const hasLegacyFiles = (await readdir(directory)).some((entry) => entry.endsWith('.json') || entry === 'codepulse-student-submissions');
    const data = !hasLegacyFiles && policy === 'demo-if-empty' ? demoData() : await loadLegacyDirectory(directory);
    const result = await importLegacy(data);
    if (result.repairedAssignments?.length) {
      console.log(`Recovered ${result.repairedAssignments.length} deleted assignments as archived history parents; assignment versions preserved.`);
    }
    console.log(`Application database initialized (${hasLegacyFiles ? 'legacy snapshot' : policy === 'demo-if-empty' ? 'explicit demo policy' : 'empty host'}; digest ${result.digest}).`);
  }
} finally { await closeDatabase(); }
