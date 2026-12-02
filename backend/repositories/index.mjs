import path from 'node:path';
import { AsyncLocalStorage } from 'node:async_hooks';
import { isDeepStrictEqual } from 'node:util';
import { models, issueCollections } from './model.mjs';
import { PostgresRepository, transaction } from './postgres.mjs';

// The fixture driver exists only for the historical file-based test corpus.
// There is no JSON fallback when a deployed database is unavailable.
export const fixtureMode = Boolean(process.env.NODE_TEST_CONTEXT) && !process.env.DATABASE_URL;
const fixtures = fixtureMode ? await import('../test/support/fixture-repository.mjs') : null;
const instances = new Map();
const requestReads = new AsyncLocalStorage();
export const withRepositoryRequest = (callback) => requestReads.run(new Map(), callback);
export function repository(name) {
  if (!models[name]) throw new Error(`Unknown repository: ${name}`);
  if (!instances.has(name)) instances.set(name, fixtureMode ? fixtures.repository(name) : new PostgresRepository(name));
  return instances.get(name);
}
export function repositoryFor(legacyPath) {
  const name = Object.keys(models).find((key) => models[key].file === path.basename(legacyPath));
  if (!name) throw new Error(`No repository mapped for ${legacyPath}`);
  return repository(name);
}
export async function readRecords(legacyPath, seed = []) {
  const repo = repositoryFor(legacyPath);
  const records = await repo.read(seed);
  requestReads.getStore()?.set(repo.name, structuredClone(records));
  return records;
}
export async function saveRecords(legacyPath, records) {
  const repo = repositoryFor(legacyPath);
  if (fixtureMode) return repo.write(records);
  return transaction(async () => {
    const expected = requestReads.getStore()?.get(repo.name);
    if (expected && !isDeepStrictEqual(await repo.read(), expected)) {
      throw Object.assign(new Error('Data changed; reload and retry.'), { status: 409, code: 'REPOSITORY_CONFLICT' });
    }
    await repo.write(records);
    requestReads.getStore()?.set(repo.name, structuredClone(records));
  });
}
export const mutateRecords = (legacyPath, seed, callback) => repositoryFor(legacyPath).mutate(callback, seed);
export const unitOfWork = (callback, options) => fixtureMode ? callback() : transaction(callback, options);
export function issueStateRepository(file, initialState) {
  if (fixtureMode) return fixtures.stateRepository(file, initialState);
  const read = () => transaction(async () => {
    const state = {};
    for (const name of issueCollections) state[name] = await repository(name).read();
    return state;
  }, { readOnly: true });
  return {
    read,
    mutate: (callback) => transaction(async () => {
      const state = await read();
      const value = await callback(state);
      for (const name of issueCollections) await repository(name).write(state[name]);
      return value;
    }),
  };
}
