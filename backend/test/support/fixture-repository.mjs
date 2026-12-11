// Only imported by repositories/index.mjs under node --test without DATABASE_URL.
import { mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { DATA_DIRECTORY } from '../../config.mjs';
import { models } from '../../repositories/model.mjs';
if (!process.env.NODE_TEST_CONTEXT) throw new Error('Fixture repository is test-only.');
let queue = Promise.resolve();
async function read(file, seed) {
  try { return JSON.parse(await readFile(file, 'utf8')); }
  catch (error) { if (error.code !== 'ENOENT') throw error; await write(file, seed); return structuredClone(seed); }
}
async function write(file, value) {
  await mkdir(path.dirname(file), { recursive: true });
  const temporary = `${file}.${randomUUID()}.tmp`;
  await writeFile(temporary, JSON.stringify(value), 'utf8');
  await rename(temporary, file);
}
export function stateRepository(file, initial) {
  const load = async () => ({ ...initial(), ...await read(file, {}) });
  return { read: () => queue.then(load), mutate: (callback) => {
    const result = queue.then(async () => { const value = await load(); const result = await callback(value); await write(file, value); return result; });
    queue = result.catch(() => {}); return result;
  } };
}
export function repository(name) {
  const file = path.join(DATA_DIRECTORY, models[name].file ?? `fixture-${name}.json`);
  return {
    name,
    read: (seed = []) => { const result = queue.then(() => read(file, seed)); queue = result.catch(() => {}); return result; },
    write: (records) => { const result = queue.then(() => write(file, records)); queue = result.catch(() => {}); return result; },
    mutate(callback, seed = []) {
      const result = queue.then(async () => { const records = await read(file, seed); const value = await callback(records); await write(file, records); return value; });
      queue = result.catch(() => {}); return result;
    },
    upsert(record) { return this.mutate((records) => { const index = records.findIndex((item) => item.id === record.id); if (index < 0) records.push(record); else records[index] = record; return record; }); },
    async findById(id) { return (await this.read()).find((item) => item.id === id) ?? null; },
  };
}
