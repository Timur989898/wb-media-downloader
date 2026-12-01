// @vitest-environment node
import { openDB } from 'idb';
import { describe, expect, it } from 'vitest';

import { runTransaction } from './run-transaction';

describe('runTransaction', () => {
  it('rolls back earlier writes when the work fails midway', async () => {
    const database = await openDB(`tx-${crypto.randomUUID()}`, 1, {
      upgrade: (db) => db.createObjectStore('items'),
    });
    const transaction = database.transaction('items', 'readwrite');

    await expect(
      runTransaction(transaction, async () => {
        await transaction.store.put('written', 'key');
        throw new Error('failed after the first write');
      }),
    ).rejects.toThrow('failed after the first write');

    await expect(database.get('items', 'key')).resolves.toBeUndefined();
  });
});
