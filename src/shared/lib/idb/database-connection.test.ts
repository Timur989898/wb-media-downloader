// @vitest-environment node
import { openDB } from 'idb';
import { describe, expect, it, vi } from 'vitest';

import { createDatabaseConnection } from './database-connection';

type TestSchema = { items: { key: string; value: string } };

const createConnection = (name = `db-${crypto.randomUUID()}`) =>
  createDatabaseConnection<TestSchema>({
    name,
    version: 1,
    upgrade: (database) => {
      database.createObjectStore('items');
    },
  });

describe('createDatabaseConnection', () => {
  it('opens the database once and shares the connection', async () => {
    const getDatabase = createConnection();

    const [first, second] = await Promise.all([getDatabase(), getDatabase()]);

    expect(first).not.toBeNull();
    expect(first).toBe(second);
  });

  it('resolves to null when IndexedDB is unavailable', async () => {
    vi.stubGlobal('indexedDB', undefined);

    await expect(createConnection()()).resolves.toBeNull();
  });

  it('steps aside when another tab upgrades the schema, then degrades to null', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const name = `db-${crypto.randomUUID()}`;
    const getDatabase = createConnection(name);
    await getDatabase();

    // Simulates a newer app version in another tab. Without `blocking` handling this would hang.
    const newer = await openDB(name, 2);
    newer.close();

    await expect(getDatabase()).resolves.toBeNull();
  });
});
