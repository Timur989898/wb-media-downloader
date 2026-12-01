import { bestEffort } from './best-effort';
import { createDatabaseConnection } from './database-connection';

const STORE = 'entries';

type KeyValueSchema<Value> = {
  [STORE]: { key: string; value: Value };
};

export type KeyValueStore<Value> = {
  get: (key: string) => Promise<Value | undefined>;
  set: (key: string, value: Value) => Promise<void>;
  delete: (key: string) => Promise<void>;
};

/**
 * Minimal async key-value storage in a dedicated IndexedDB database.
 * Values are stored as structured clones, so no JSON round-trip is needed.
 */
export function createKeyValueStore<Value>(databaseName: string): KeyValueStore<Value> {
  const getDatabase = createDatabaseConnection<KeyValueSchema<Value>>({
    name: databaseName,
    version: 1,
    upgrade: (database) => {
      database.createObjectStore(STORE);
    },
  });

  return {
    get: (key) =>
      bestEffort(
        `read "${key}" from ${databaseName}`,
        async () => (await getDatabase())?.get(STORE, key),
        undefined,
      ),
    set: (key, value) =>
      bestEffort(
        `write "${key}" to ${databaseName}`,
        async () => {
          await (await getDatabase())?.put(STORE, value, key);
        },
        undefined,
      ),
    delete: (key) =>
      bestEffort(
        `delete "${key}" from ${databaseName}`,
        async () => {
          await (await getDatabase())?.delete(STORE, key);
        },
        undefined,
      ),
  };
}
