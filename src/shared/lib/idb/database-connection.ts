import { type DBSchema, type IDBPDatabase, openDB, type OpenDBCallbacks } from 'idb';

type DatabaseConnectionOptions<Schema extends DBSchema> = {
  name: string;
  version: number;
  upgrade: NonNullable<OpenDBCallbacks<Schema>['upgrade']>;
};

export type GetDatabase<Schema extends DBSchema> = () => Promise<IDBPDatabase<Schema> | null>;

/**
 * Lazily opens an IndexedDB database on first use and shares the connection.
 *
 * Resolves to `null` when IndexedDB is unavailable or cannot be opened (unsupported browser,
 * blocked storage, a newer schema already opened by another tab), so callers can degrade to
 * "no storage" instead of failing.
 */
export function createDatabaseConnection<Schema extends DBSchema>({
  name,
  version,
  upgrade,
}: DatabaseConnectionOptions<Schema>): GetDatabase<Schema> {
  let connection: Promise<IDBPDatabase<Schema> | null> | null = null;

  const open = async () => {
    // Typed as always present, but missing in some environments (old browsers, workers, tests).
    if ((globalThis.indexedDB as IDBFactory | undefined) === undefined) {
      return null;
    }

    try {
      const database = await openDB<Schema>(name, version, {
        upgrade,
        // Another tab wants to upgrade the schema: release the connection instead of blocking it.
        blocking: () => {
          database.close();
          connection = null;
        },
        // The browser closed the connection abnormally (e.g. site data was cleared).
        terminated: () => {
          connection = null;
        },
      });
      return database;
    } catch (error) {
      console.warn(`[storage] Cannot open IndexedDB "${name}", continuing without it.`, error);
      return null;
    }
  };

  return () => (connection ??= open());
}
