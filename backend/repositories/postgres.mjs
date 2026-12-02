import pg from 'pg';
import { AsyncLocalStorage } from 'node:async_hooks';
import { isDeepStrictEqual } from 'node:util';
import { models, tableName, keyOf } from './model.mjs';

const context = new AsyncLocalStorage();
let pool;
export function databasePool() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required. Run db:migrate and db:import before starting the backend.');
  pool ??= new pg.Pool({ connectionString: process.env.DATABASE_URL, max: Number(process.env.DATABASE_POOL_SIZE ?? 10), connectionTimeoutMillis: 10000,
    ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: true } : undefined });
  return pool;
}
export const closeDatabase = async () => { if (pool) { await pool.end(); pool = undefined; } };
const quote = (name) => `"${name}"`;
export async function transaction(operation, { readOnly = false } = {}) {
  const inherited = context.getStore();
  if (inherited?.active) return operation(inherited.client);
  const client = await databasePool().connect();
  let queries = Promise.resolve();
  const transactionClient = { query: (...args) => {
    const result = queries.then(() => client.query(...args));
    queries = result.catch(() => {});
    return result;
  } };
  const session = { client: transactionClient, active: true };
  try {
    await client.query(readOnly ? 'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY' : 'BEGIN');
    await client.query("SET LOCAL lock_timeout = '15s'");
    if (!readOnly) await client.query("SELECT pg_advisory_xact_lock(1936747858, 1)");
    const result = await context.run(session, () => operation(transactionClient));
    session.active = false;
    await client.query('COMMIT');
    return result;
  } catch (error) { await client.query('ROLLBACK'); throw error; }
  finally { session.active = false; client.release(); }
}

export class PostgresRepository {
  constructor(name) {
    if (!models[name]) throw new Error(`Unknown repository ${name}`);
    this.name = name;
    this.model = models[name];
    this.table = `spm.${quote(tableName(name))}`;
  }
  async read() {
    return transaction(async (client) => {
      const { rows } = await client.query(`SELECT * FROM ${this.table} ORDER BY position, id`);
      const records = rows.map((row) => {
        const record = { ...row.attributes };
        for (const field of row.present_fields) record[field] = row[field];
        return record;
      });
      for (const [field, childTable] of Object.entries(this.model.children)) {
        const children = (await client.query(`SELECT parent_id, attributes FROM spm.${quote(childTable)} ORDER BY parent_id, position`)).rows;
        const byParent = new Map();
        for (const child of children) {
          const list = byParent.get(child.parent_id) ?? [];
          list.push(child.attributes); byParent.set(child.parent_id, list);
        }
        for (const record of records) {
          if (Object.hasOwn(record, field)) record[field] = byParent.get(keyOf(this.name, record)) ?? [];
        }
      }
      return records;
    }, { readOnly: true });
  }
  async write(records) {
    if (!Array.isArray(records)) throw new Error(`${this.name} must be an array`);
    return transaction(async (client) => {
      const previous = await this.read();
      const before = new Map(previous.map((record) => [keyOf(this.name, record), record]));
      const ids = records.map((record) => keyOf(this.name, record));
      if (new Set(ids).size !== ids.length) throw new Error(`Duplicate identity in ${this.name}`);
      for (const [position, record] of records.entries()) {
        const id = ids[position];
        if (isDeepStrictEqual(before.get(id), record) && previous[position] && keyOf(this.name, previous[position]) === id) continue;
        const attributes = { ...record };
        const fields = Object.keys(this.model.fields);
        const present = fields.filter((field) => Object.hasOwn(record, field) && record[field] !== undefined);
        for (const field of fields) delete attributes[field];
        for (const field of Object.keys(this.model.children)) if (Array.isArray(attributes[field])) attributes[field] = [];
        const columns = ['id', 'position', 'attributes', 'present_fields', ...fields];
        const values = [id, position, JSON.stringify(attributes), present, ...fields.map((field) => record[field] ?? null)];
        await client.query(`INSERT INTO ${this.table} (${columns.map(quote).join(',')}) VALUES (${values.map((_, i) => `$${i + 1}`).join(',')}) ON CONFLICT (id) DO UPDATE SET ${columns.slice(1).map((column) => `${quote(column)}=EXCLUDED.${quote(column)}`).join(',')}`, values);
        for (const [field, childTable] of Object.entries(this.model.children)) {
          await client.query(`DELETE FROM spm.${quote(childTable)} WHERE parent_id=$1`, [id]);
          for (const [index, child] of (record[field] ?? []).entries()) {
            await client.query(`INSERT INTO spm.${quote(childTable)} (parent_id, position, attributes) VALUES ($1,$2,$3)`, [id, index, JSON.stringify(child)]);
          }
        }
      }
      await client.query(`DELETE FROM ${this.table} WHERE NOT (id = ANY($1::text[]))`, [ids]);
    });
  }
  async mutate(callback) {
    return transaction(async () => {
      const records = await this.read();
      const result = await callback(records);
      await this.write(records);
      return result;
    });
  }
  async upsert(record) {
    return this.mutate((records) => {
      const index = records.findIndex((item) => keyOf(this.name, item) === keyOf(this.name, record));
      if (index < 0) records.push(record); else records[index] = record;
      return record;
    });
  }
  async findById(id) {
    // Session lookup must not load the entire session table on every request.
    if (Object.keys(this.model.children).length) return (await this.read()).find((item) => keyOf(this.name, item) === String(id)) ?? null;
    return transaction(async (client) => {
      const row = (await client.query(`SELECT * FROM ${this.table} WHERE id=$1`, [String(id)])).rows[0];
      if (!row) return null;
      const record = { ...row.attributes };
      for (const field of row.present_fields) record[field] = row[field];
      return record;
    }, { readOnly: true });
  }
}
