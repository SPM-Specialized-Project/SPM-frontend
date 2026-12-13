import { describe, expect, it } from 'vitest';

import { clearRemoteDataStores, createRemoteDataStore } from './data-store';

describe('authenticated remote data', () => {
  it('never substitutes fixture records for a missing or failed response', async () => {
    const store = createRemoteDataStore([{ id: 'fixture-other-person' }], {
      list: async () => { throw new Error('unavailable'); },
    });
    expect(store.list()).toEqual([]);
    await expect(store.refresh()).rejects.toThrow('unavailable');
    expect(store.list()).toEqual([]);
  });
  it('clears cached records and ignores a response from before logout', async () => {
    let complete!: (records: { id: string }[]) => void;
    const store = createRemoteDataStore<{ id: string }>([], {
      list: () => new Promise((resolve) => { complete = resolve; }),
    });
    store.upsert({ id: 'previous-user' });
    const refresh = store.refresh();
    clearRemoteDataStores();
    complete([{ id: 'late-private-record' }]);
    await refresh;
    expect(store.list()).toEqual([]);
  });
});
