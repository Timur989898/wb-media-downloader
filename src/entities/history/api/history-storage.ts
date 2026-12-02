import { bestEffort, createDatabaseConnection, runTransaction } from '@/shared/lib/idb';

import type { HistoryEntry, HistoryRecord } from '../model/types';

/**
 * Older entries lack later fields: without `source` they are WB products, without
 * `mediaVersion` the version is unknown.
 */
type StoredHistoryEntry = Omit<HistoryEntry, 'source' | 'mediaVersion'> & {
  source?: HistoryEntry['source'];
  mediaVersion?: HistoryEntry['mediaVersion'];
};

type HistorySchema = {
  entries: { key: number; value: StoredHistoryEntry; indexes: { 'by-last-viewed': number } };
};

type HistoryStorageOptions = {
  databaseName: string;
  /** Max entries kept; the least recently viewed are dropped first. */
  limit: number;
  now?: () => number;
};

export function createHistoryStorage({
  databaseName,
  limit,
  now = Date.now,
}: HistoryStorageOptions) {
  const getDatabase = createDatabaseConnection<HistorySchema>({
    name: databaseName,
    version: 1,
    upgrade: (database) => {
      database
        .createObjectStore('entries', { keyPath: 'nm' })
        .createIndex('by-last-viewed', 'lastViewedAt');
    },
  });

  /** Most recently viewed first. */
  const list = () =>
    bestEffort(
      'read history',
      async () => {
        const database = await getDatabase();
        if (!database) return [];

        const entries = await database.getAllFromIndex('entries', 'by-last-viewed');
        return entries
          .reverse()
          .map(({ source = 'wb', mediaVersion = null, ...entry }): HistoryEntry => ({
            ...entry,
            source,
            mediaVersion,
          }));
      },
      [] as HistoryEntry[],
    );

  /** Adds a product or moves it to the top, refreshing its snapshot. */
  const record = (snapshot: HistoryRecord) =>
    bestEffort(
      `record ${snapshot.nm} in history`,
      async () => {
        const database = await getDatabase();
        if (!database) return;

        const transaction = database.transaction('entries', 'readwrite');
        await runTransaction(transaction, async () => {
          const { store } = transaction;
          const timestamp = now();
          const previous = await store.get(snapshot.nm);

          // Fields are copied explicitly so a wider object (e.g. a full product) can't leak in.
          await store.put({
            nm: snapshot.nm,
            source: snapshot.source,
            title: snapshot.title,
            brand: snapshot.brand,
            photoCount: snapshot.photoCount,
            hasVideo: snapshot.hasVideo,
            mediaVersion: snapshot.mediaVersion,
            firstViewedAt: previous?.firstViewedAt ?? timestamp,
            lastViewedAt: timestamp,
          });

          let excess = (await store.count()) - limit;
          let cursor = await store.index('by-last-viewed').openCursor();
          while (cursor && excess > 0) {
            await cursor.delete();
            excess -= 1;
            cursor = await cursor.continue();
          }
        });
      },
      undefined,
    );

  const remove = (nm: number) =>
    bestEffort(
      `remove ${nm} from history`,
      async () => {
        await (await getDatabase())?.delete('entries', nm);
      },
      undefined,
    );

  const clear = () =>
    bestEffort(
      'clear history',
      async () => {
        await (await getDatabase())?.clear('entries');
      },
      undefined,
    );

  return { list, record, remove, clear };
}

export const historyStorage = createHistoryStorage({ databaseName: 'wb-history', limit: 50 });
