import { dehydrate, QueryClient } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';

import { shouldPersistQuery } from './meta';

const persistedKeys = (client: QueryClient) =>
  dehydrate(client, { shouldDehydrateQuery: shouldPersistQuery }).queries.map((q) => q.queryKey);

describe('shouldPersistQuery', () => {
  it('persists only successful queries that opted in', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    await client.query({ queryKey: ['plain'], queryFn: () => 1 });
    await client.query({ queryKey: ['opted-in'], queryFn: () => 2, meta: { persist: true } });
    await client
      .query({
        queryKey: ['failed'],
        queryFn: () => Promise.reject(new Error('boom')),
        meta: { persist: true },
      })
      .catch(() => {});

    expect(persistedKeys(client)).toEqual([['opted-in']]);
  });
});
