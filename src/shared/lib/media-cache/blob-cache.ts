import { bestEffort, createDatabaseConnection, runTransaction } from '@/shared/lib/idb';

type EntryInfo = {
  key: string;
  size: number;
  createdAt: number;
  lastAccessedAt: number;
};

// Blobs and their metadata live in separate stores, so size accounting and LRU eviction
// only touch the small metadata records, never the blobs themselves.
type BlobCacheSchema = {
  blobs: { key: string; value: Blob };
  entries: { key: string; value: EntryInfo; indexes: { 'by-last-access': number } };
};

export type BlobCacheStats = {
  entryCount: number;
  totalBytes: number;
  maxBytes: number;
};

export type BlobCache = {
  get: (key: string) => Promise<Blob | undefined>;
  /**
   * Stores the blob, evicting least recently used entries to stay within `maxBytes`.
   * Resolves to `false` when the blob was not stored (too large, storage unavailable or full).
   */
  set: (key: string, blob: Blob) => Promise<boolean>;
  delete: (key: string) => Promise<void>;
  clear: () => Promise<void>;
  getStats: () => Promise<BlobCacheStats>;
};

type BlobCacheOptions = {
  databaseName: string;
  maxBytes: number;
  /** Clock for LRU ordering; injectable for deterministic tests. */
  now?: () => number;
};

/** Size-bounded LRU cache of blobs in IndexedDB. Best-effort: failures behave like cache misses. */
export function createBlobCache({
  databaseName,
  maxBytes,
  now = Date.now,
}: BlobCacheOptions): BlobCache {
  const getDatabase = createDatabaseConnection<BlobCacheSchema>({
    name: databaseName,
    version: 1,
    upgrade: (database) => {
      database.createObjectStore('blobs');
      database
        .createObjectStore('entries', { keyPath: 'key' })
        .createIndex('by-last-access', 'lastAccessedAt');
    },
  });

  const get = (key: string) =>
    bestEffort(
      `read "${key}" from ${databaseName}`,
      async () => {
        const database = await getDatabase();
        if (!database) return undefined;

        const transaction = database.transaction(['blobs', 'entries'], 'readwrite');
        return runTransaction(transaction, async () => {
          const entries = transaction.objectStore('entries');
          const [blob, entry] = await Promise.all([
            transaction.objectStore('blobs').get(key),
            entries.get(key),
          ]);
          if (blob && entry) {
            await entries.put({ ...entry, lastAccessedAt: now() });
          }
          return blob;
        });
      },
      undefined,
    );

  const set = (key: string, blob: Blob) =>
    bestEffort(
      `write "${key}" to ${databaseName}`,
      async () => {
        if (blob.size > maxBytes) return false;

        const database = await getDatabase();
        if (!database) return false;

        const transaction = database.transaction(['blobs', 'entries'], 'readwrite');
        return runTransaction(transaction, async () => {
          const blobs = transaction.objectStore('blobs');
          const entries = transaction.objectStore('entries');
          const timestamp = now();
          const previous = await entries.get(key);

          await blobs.put(blob, key);
          await entries.put({
            key,
            size: blob.size,
            createdAt: previous?.createdAt ?? timestamp,
            lastAccessedAt: timestamp,
          });

          let totalBytes = (await entries.getAll()).reduce((sum, entry) => sum + entry.size, 0);
          let cursor = await entries.index('by-last-access').openCursor();
          while (cursor && totalBytes > maxBytes) {
            if (cursor.value.key !== key) {
              totalBytes -= cursor.value.size;
              await blobs.delete(cursor.value.key);
              await cursor.delete();
            }
            cursor = await cursor.continue();
          }
          return true;
        });
      },
      false,
    );

  const remove = (key: string) =>
    bestEffort(
      `delete "${key}" from ${databaseName}`,
      async () => {
        const database = await getDatabase();
        if (!database) return;

        const transaction = database.transaction(['blobs', 'entries'], 'readwrite');
        await runTransaction(transaction, async () => {
          await Promise.all([
            transaction.objectStore('blobs').delete(key),
            transaction.objectStore('entries').delete(key),
          ]);
        });
      },
      undefined,
    );

  const clear = () =>
    bestEffort(
      `clear ${databaseName}`,
      async () => {
        const database = await getDatabase();
        if (!database) return;

        const transaction = database.transaction(['blobs', 'entries'], 'readwrite');
        await runTransaction(transaction, async () => {
          await Promise.all([
            transaction.objectStore('blobs').clear(),
            transaction.objectStore('entries').clear(),
          ]);
        });
      },
      undefined,
    );

  const emptyStats: BlobCacheStats = { entryCount: 0, totalBytes: 0, maxBytes };

  const getStats = () =>
    bestEffort(
      `read stats of ${databaseName}`,
      async () => {
        const database = await getDatabase();
        if (!database) return emptyStats;

        const entries = await database.getAll('entries');
        return {
          entryCount: entries.length,
          totalBytes: entries.reduce((sum, entry) => sum + entry.size, 0),
          maxBytes,
        };
      },
      emptyStats,
    );

  return { get, set, delete: remove, clear, getStats };
}
