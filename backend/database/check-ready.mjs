import { databasePool, closeDatabase } from '../repositories/postgres.mjs';
try {
  const result = await databasePool().query("SELECT version FROM spm.schema_migrations WHERE version LIKE 'json-import-%'");
  if (!result.rowCount) throw new Error('Database has not been initialized. Import the quiesced legacy data (or explicitly seed development data) before switching the release.');
  console.log('Database initialized and ready.');
} finally { await closeDatabase(); }
