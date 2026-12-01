// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { remuxTsToMp4 } from './remux-ts';

// The first 260 KB of a WB 1440p segment: enough for a key frame plus audio.
const sample = new Uint8Array(
  readFileSync(new URL('./__fixtures__/wb-604174866-segment-head.mpegts', import.meta.url)),
);

/** Top-level MP4 box types in order. */
const boxTypes = (bytes: Uint8Array) => {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const types: string[] = [];
  for (let offset = 0; offset + 8 <= bytes.byteLength;) {
    const size = view.getUint32(offset);
    types.push(String.fromCharCode(...bytes.subarray(offset + 4, offset + 8)));
    if (size < 8) break;
    offset += size;
  }
  return types;
};

const contains = (bytes: Uint8Array, text: string) =>
  Buffer.from(bytes).includes(text, 0, 'latin1');

describe('remuxTsToMp4', () => {
  it('repackages a WB MPEG-TS segment into an MP4 with H.264 video and AAC audio', () => {
    const mp4 = remuxTsToMp4([sample]);

    expect(boxTypes(mp4)).toEqual(['ftyp', 'moov', 'moof', 'mdat', 'moof', 'mdat']);
    expect(contains(mp4, 'avc1')).toBe(true);
    expect(contains(mp4, 'mp4a')).toBe(true);
  });

  it('keeps one init segment when given several segments', () => {
    const mp4 = remuxTsToMp4([sample, sample]);

    expect(boxTypes(mp4).filter((type) => type === 'moov')).toHaveLength(1);
  });

  it('fails clearly on data without a stream', () => {
    expect(() => remuxTsToMp4([new Uint8Array(188 * 10)])).toThrow(
      'No audio or video found in the stream',
    );
  });
});
