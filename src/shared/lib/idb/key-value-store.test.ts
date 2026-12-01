// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { createKeyValueStore } from './key-value-store';

const createStore = <Value>() => createKeyValueStore<Value>(`kv-${crypto.randomUUID()}`);

describe('createKeyValueStore', () => {
  it('round-trips structured values', async () => {
    const store = createStore<{ id: number; tags: string[]; at: Date }>();
    const value = { id: 1, tags: ['a', 'b'], at: new Date(0) };

    await store.set('key', value);

    await expect(store.get('key')).resolves.toEqual(value);
  });

  it('returns undefined for a missing key', async () => {
    await expect(createStore<string>().get('missing')).resolves.toBeUndefined();
  });

  it('overwrites and deletes values', async () => {
    const store = createStore<string>();

    await store.set('key', 'first');
    await store.set('key', 'second');
    await expect(store.get('key')).resolves.toBe('second');

    await store.delete('key');
    await expect(store.get('key')).resolves.toBeUndefined();
  });
});
