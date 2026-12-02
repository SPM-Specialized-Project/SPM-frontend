import { databasePool, closeDatabase } from '../repositories/postgres.mjs';
try {
  const result = await databasePool().query("SELECT 1 FROM spm.schema_migrations WHERE version LIKE 'json-import-%'");
  // 3 is a confirmed uninitialized database; a connection failure is unknown.
  process.exitCode = result.rowCount ? 0 : 3;
} catch { process.exitCode = 1; }
finally { await closeDatabase(); }
