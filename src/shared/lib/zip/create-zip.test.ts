// @vitest-environment node
import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';

import { createZip } from './create-zip';

const unzip = async (zip: Blob) => {
  const files = unzipSync(new Uint8Array(await zip.arrayBuffer()));
  return Object.fromEntries(Object.entries(files).map(([name, bytes]) => [name, strFromU8(bytes)]));
};

describe('createZip', () => {
  it('packs files under their names, round-tripping the content', async () => {
    const zip = await createZip([
      { name: '604174866_01.webp', blob: new Blob(['first photo']) },
      { name: '604174866_02.webp', blob: new Blob(['второе фото']) },
    ]);

    expect(zip.type).toBe('application/zip');
    await expect(unzip(zip)).resolves.toEqual({
      '604174866_01.webp': 'first photo',
      '604174866_02.webp': 'второе фото',
    });
  });

  it('stores files without compression', async () => {
    const content = 'a'.repeat(10_000); // would shrink to almost nothing with deflate

    const zip = await createZip([{ name: 'a.txt', blob: new Blob([content]) }]);

    expect(zip.size).toBeGreaterThan(content.length);
  });

  it('refuses duplicate names instead of silently losing a file', () => {
    expect(() =>
      createZip([
        { name: 'photo.webp', blob: new Blob(['1']) },
        { name: 'photo.webp', blob: new Blob(['2']) },
      ]),
    ).toThrow('Duplicate file name in zip: photo.webp');
  });
});
