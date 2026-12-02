import { describe, expect, it } from 'vitest';

import { hashString } from './hash-string';

describe('hashString', () => {
  it('is stable for the same text and differs for different texts', () => {
    const playlist = '#EXTM3U\n#EXTINF:4.433\n1.ts\n#EXT-X-ENDLIST';

    expect(hashString(playlist)).toBe(hashString(playlist));
    expect(hashString(playlist)).not.toBe(hashString(playlist.replace('1.ts', '2.ts')));
    expect(hashString('')).toMatch(/^[0-9a-z]+$/);
  });
});
