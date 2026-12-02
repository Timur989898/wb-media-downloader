import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import type { PersistQueryClientOptions } from '@tanstack/react-query-persist-client';

import { createKeyValueStore } from '@/shared/lib/idb';
import { shouldPersistQuery } from '@/shared/lib/query';

const HOUR = 60 * 60 * 1000;

/** Persisted queries older than this are dropped on restore. */
export const PERSIST_MAX_AGE = 24 * HOUR;

/**
 * Bump when the shape or meaning of persisted query data changes, so caches written by an
 * older version are discarded instead of shown. History:
 * 2 — brands are NFKC-normalized ("🄾🄱🄾" → "OBO").
 * 3 — products carry their data source; product query keys include it.
 */
const PERSISTED_CACHE_VERSION = '3';

const storage = createKeyValueStore<string>('wb-query-cache');

// The stable persister API works with strings; the persisted payload is small (opt-in queries
// only) and writes are throttled, so the JSON round-trip is negligible.
const persister = createAsyncStoragePersister({
  storage: {
    getItem: storage.get,
    setItem: storage.set,
    removeItem: storage.delete,
  },
  key: 'query-client',
  throttleTime: 1000,
});

export const persistOptions = {
  persister,
  maxAge: PERSIST_MAX_AGE,
  buster: PERSISTED_CACHE_VERSION,
  dehydrateOptions: { shouldDehydrateQuery: shouldPersistQuery },
} satisfies Omit<PersistQueryClientOptions, 'queryClient'>;
