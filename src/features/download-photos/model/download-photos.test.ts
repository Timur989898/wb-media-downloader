// @vitest-environment node
import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';

import type { Product } from '@/entities/product';
import type { BlobStore } from '@/shared/lib/download';
import { mockFetch, streamedResponse } from '@/shared/lib/test';

import { downloadPhotos, photoFileName } from './download-photos';

const cdn = 'https://basket-30.wbbasket.ru/vol6041/part604174/604174866/images';

const product = (version = '1'): Product => ({
  source: 'wb',
  article: 604174866,
  title: 'Джинсы',
  brand: null,
  version,
  video: null,
  photos: [1, 2, 3].map((index) => ({
    index,
    thumbnailUrl: `${cdn}/c246x328/${index}.webp`,
    originalUrls: [`${cdn}/hq/${index}.webp`, `${cdn}/big/${index}.webp`],
  })),
});

const unzip = async (zip: Blob) =>
  Object.fromEntries(
    Object.entries(unzipSync(new Uint8Array(await zip.arrayBuffer()))).map(([name, bytes]) => [
      name,
      strFromU8(bytes),
    ]),
  );

const memoryStore = (): BlobStore & { keys: () => string[] } => {
  const map = new Map<string, Blob>();
  return {
    get: (key) => Promise.resolve(map.get(key)),
    set: (key, blob) => Promise.resolve(map.set(key, blob)),
    keys: () => [...map.keys()],
  };
};

describe('downloadPhotos', () => {
  it('zips the chosen photos in the best available quality under sortable names', async () => {
    // hq is missing for photo 1 on the CDN: big is used instead.
    mockFetch((url) =>
      url.includes('/hq/1.') ? new Response(null, { status: 404 }) : streamedResponse([url]),
    );
    const item = product();

    const archive = await downloadPhotos(item, [item.photos[0]!, item.photos[2]!]);

    expect(archive).toMatchObject({
      fileName: '604174866_photos.zip',
      savedCount: 2,
      failedIndexes: [],
    });
    await expect(unzip(archive.zip)).resolves.toEqual({
      '604174866_01.webp': `${cdn}/big/1.webp`,
      '604174866_03.webp': `${cdn}/hq/3.webp`,
    });
  });

  it('still saves the archive when some photos fail, reporting which', async () => {
    mockFetch((url) =>
      url.includes('/2.') ? new Response(null, { status: 404 }) : streamedResponse([url]),
    );
    const item = product();

    const archive = await downloadPhotos(item, item.photos);

    expect(archive.savedCount).toBe(2);
    expect(archive.failedIndexes).toEqual([2]);
    expect(Object.keys(await unzip(archive.zip))).toEqual([
      '604174866_01.webp',
      '604174866_03.webp',
    ]);
  });

  it('fails when no photo could be downloaded', async () => {
    mockFetch(() => new Response(null, { status: 404 }));

    await expect(downloadPhotos(product(), product().photos)).rejects.toThrow(
      'None of the photos could be downloaded',
    );
  });

  it('reuses cached photos until the card version changes', async () => {
    const fetchMock = mockFetch((url) => streamedResponse([url]));
    const cache = memoryStore();

    await downloadPhotos(product('1'), product('1').photos, { cache });
    await downloadPhotos(product('1'), product('1').photos, { cache });
    expect(fetchMock).toHaveBeenCalledTimes(3);

    await downloadPhotos(product('2'), product('2').photos, { cache });
    expect(fetchMock).toHaveBeenCalledTimes(6);
    expect(cache.keys()).toContain('photo:wb:604174866:2:1');
  });
});

describe('photoFileName', () => {
  it('pads the index and picks the extension from the type', () => {
    expect(photoFileName(1, 7, 'image/webp')).toBe('1_07.webp');
    expect(photoFileName(1, 12, 'image/jpeg')).toBe('1_12.jpg');
    expect(photoFileName(1, 3, '')).toBe('1_03.webp');
  });
});
