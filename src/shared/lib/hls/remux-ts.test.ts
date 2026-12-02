// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { mp4BoxTypes, wbSegmentSample } from '@/shared/lib/test';

import { remuxTsToMp4 } from './remux-ts';

const contains = (bytes: Uint8Array, text: string) =>
  Buffer.from(bytes).includes(text, 0, 'latin1');

describe('remuxTsToMp4', () => {
  it('repackages a WB MPEG-TS segment into a regular MP4 with H.264 video and AAC audio', () => {
    const mp4 = remuxTsToMp4([wbSegmentSample()]);

    expect(mp4BoxTypes(mp4)).toEqual(['ftyp', 'moov', 'mdat']);
    expect(contains(mp4, 'avc1')).toBe(true);
    expect(contains(mp4, 'mp4a')).toBe(true);
  });

  it('keeps one movie header when given several segments', () => {
    const mp4 = remuxTsToMp4([wbSegmentSample(), wbSegmentSample()]);

    expect(mp4BoxTypes(mp4).filter((type) => type === 'moov')).toHaveLength(1);
  });

  it('fails clearly on data without a stream', () => {
    expect(() => remuxTsToMp4([new Uint8Array(188 * 10)])).toThrow(
      'No audio or video found in the stream',
    );
  });
});
