import { readFile } from 'node:fs/promises';
import { databasePool, closeDatabase } from '../repositories/postgres.mjs';
const client = await databasePool().connect();
try {
  await client.query('BEGIN');
  await client.query('SELECT pg_advisory_xact_lock(1936747858, 2)');
  await client.query('CREATE SCHEMA IF NOT EXISTS spm');
  await client.query('CREATE TABLE IF NOT EXISTS spm.schema_migrations (version text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');
  const version = '001-relational-repositories';
  if (!(await client.query('SELECT 1 FROM spm.schema_migrations WHERE version=$1', [version])).rowCount) {
    await client.query(await readFile(new URL('./migrations/001-relational-repositories.sql', import.meta.url), 'utf8'));
    await client.query('INSERT INTO spm.schema_migrations(version) VALUES ($1)', [version]);
  }
  await client.query('COMMIT');
  console.log('Database schema ready (001-relational-repositories).');
} catch (error) { await client.query('ROLLBACK'); throw error; }
finally { client.release(); await closeDatabase(); }
