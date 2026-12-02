// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';

import type { HistoryRecord } from '../model/types';
import { createHistoryStorage } from './history-storage';

const product = (nm: number, overrides: Partial<HistoryRecord> = {}): HistoryRecord => ({
  nm,
  source: 'wb',
  title: `Product ${nm}`,
  brand: 'Brand',
  photoCount: 10,
  hasVideo: false,
  mediaVersion: '1700000000000',
  ...overrides,
});

const createStorage = (limit = 50) => {
  let tick = 0;
  return createHistoryStorage({
    databaseName: `history-${crypto.randomUUID()}`,
    limit,
    now: () => ++tick,
  });
};

describe('createHistoryStorage', () => {
  it('lists the most recently viewed products first', async () => {
    const storage = createStorage();
    await storage.record(product(1));
    await storage.record(product(2));
    await storage.record(product(3));

    expect((await storage.list()).map((entry) => entry.nm)).toEqual([3, 2, 1]);
  });

  it('moves a re-viewed product to the top, refreshing its snapshot but keeping firstViewedAt', async () => {
    const storage = createStorage();
    await storage.record(product(1, { photoCount: 5 }));
    await storage.record(product(2));
    await storage.record(product(1, { photoCount: 7, hasVideo: true }));

    const [top, second] = await storage.list();

    expect(top).toEqual({
      ...product(1, { photoCount: 7, hasVideo: true }),
      firstViewedAt: 1,
      lastViewedAt: 3,
    });
    expect(second?.nm).toBe(2);
  });

  it('keeps only the most recent entries within the limit', async () => {
    const storage = createStorage(2);
    await storage.record(product(1));
    await storage.record(product(2));
    await storage.record(product(3));

    expect((await storage.list()).map((entry) => entry.nm)).toEqual([3, 2]);
  });

  it('stores only snapshot fields, even when given a wider object', async () => {
    const storage = createStorage();
    const fullProduct = { ...product(1), sizes: ['41', '42'], priceRub: 4990 };

    await storage.record(fullProduct);

    expect(Object.keys((await storage.list())[0] ?? {}).sort()).toEqual(
      [
        'brand',
        'firstViewedAt',
        'hasVideo',
        'lastViewedAt',
        'mediaVersion',
        'nm',
        'photoCount',
        'source',
        'title',
      ].sort(),
    );
  });

  it('removes single entries and clears everything', async () => {
    const storage = createStorage();
    await storage.record(product(1));
    await storage.record(product(2));

    await storage.remove(1);
    expect((await storage.list()).map((entry) => entry.nm)).toEqual([2]);

    await storage.clear();
    await expect(storage.list()).resolves.toEqual([]);
  });

  it('reads entries saved before data sources existed as WB products', async () => {
    const storage = createStorage();
    const legacy: Partial<HistoryRecord> = product(1);
    delete legacy.source;
    await storage.record(legacy as HistoryRecord);

    expect((await storage.list())[0]?.source).toBe('wb');
  });

  it('keeps the media version of the last view, unknown for entries saved before it', async () => {
    const storage = createStorage();
    await storage.record(product(1, { mediaVersion: '1' }));
    await storage.record(product(1, { mediaVersion: '2' }));
    const legacy: Partial<HistoryRecord> = product(2);
    delete legacy.mediaVersion;
    await storage.record(legacy as HistoryRecord);

    const entries = await storage.list();
    expect(entries.find((entry) => entry.nm === 1)?.mediaVersion).toBe('2');
    expect(entries.find((entry) => entry.nm === 2)?.mediaVersion).toBeNull();
  });

  it('degrades to an empty history when IndexedDB is unavailable', async () => {
    vi.stubGlobal('indexedDB', undefined);
    const storage = createStorage();

    await expect(storage.record(product(1))).resolves.toBeUndefined();
    await expect(storage.list()).resolves.toEqual([]);
  });
});
