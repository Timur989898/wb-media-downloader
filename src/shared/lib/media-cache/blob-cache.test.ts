// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';

import { createBlobCache } from './blob-cache';

const bytes = (size: number, type = 'application/octet-stream') =>
  new Blob(['x'.repeat(size)], { type });

const createCache = (maxBytes = 1000) => {
  let tick = 0;
  return createBlobCache({
    databaseName: `blobs-${crypto.randomUUID()}`,
    maxBytes,
    now: () => ++tick,
  });
};

describe('createBlobCache', () => {
  it('round-trips a blob with its content and type', async () => {
    const cache = createCache();

    await expect(
      cache.set('photo', new Blob(['webp-bytes'], { type: 'image/webp' })),
    ).resolves.toBe(true);

    const blob = await cache.get('photo');
    expect(blob?.type).toBe('image/webp');
    await expect(blob?.text()).resolves.toBe('webp-bytes');
  });

  it('returns undefined for a missing key', async () => {
    await expect(createCache().get('missing')).resolves.toBeUndefined();
  });

  it('evicts the least recently used entries when over the size limit', async () => {
    const cache = createCache(10);
    await cache.set('a', bytes(4));
    await cache.set('b', bytes(4));
    await cache.get('a'); // "a" is now more recently used than "b"

    await cache.set('c', bytes(4));

    await expect(cache.get('a')).resolves.toBeDefined();
    await expect(cache.get('b')).resolves.toBeUndefined();
    await expect(cache.get('c')).resolves.toBeDefined();
    await expect(cache.getStats()).resolves.toEqual({ entryCount: 2, totalBytes: 8, maxBytes: 10 });
  });

  it('replaces an entry under the same key without double-counting its size', async () => {
    const cache = createCache();
    await cache.set('video', bytes(100));
    await cache.set('video', bytes(30));

    await expect(cache.getStats()).resolves.toMatchObject({ entryCount: 1, totalBytes: 30 });
  });

  it('refuses a blob larger than the whole cache', async () => {
    const cache = createCache(10);

    await expect(cache.set('huge', bytes(11))).resolves.toBe(false);
    await expect(cache.getStats()).resolves.toMatchObject({ entryCount: 0, totalBytes: 0 });
  });

  it('deletes single entries and clears everything', async () => {
    const cache = createCache();
    await cache.set('a', bytes(1));
    await cache.set('b', bytes(2));

    await cache.delete('a');
    await expect(cache.get('a')).resolves.toBeUndefined();
    await expect(cache.getStats()).resolves.toMatchObject({ entryCount: 1, totalBytes: 2 });

    await cache.clear();
    await expect(cache.getStats()).resolves.toMatchObject({ entryCount: 0, totalBytes: 0 });
  });

  it('behaves as an always-empty cache when IndexedDB is unavailable', async () => {
    vi.stubGlobal('indexedDB', undefined);
    const cache = createCache();

    await expect(cache.set('a', bytes(1))).resolves.toBe(false);
    await expect(cache.get('a')).resolves.toBeUndefined();
    await expect(cache.getStats()).resolves.toEqual({
      entryCount: 0,
      totalBytes: 0,
      maxBytes: 1000,
    });
  });
});
