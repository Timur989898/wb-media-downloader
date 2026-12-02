// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { fragmentedMp4Sample, mp4BoxTypes } from '@/shared/lib/test';

import { flattenFragmentedMp4 } from './flatten-mp4';

type Box = { type: string; start: number; end: number };

const view = (bytes: Uint8Array) => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

function boxes(bytes: Uint8Array, start = 0, end = bytes.byteLength) {
  const result: Box[] = [];
  for (let offset = start; offset + 8 <= end;) {
    const size = view(bytes).getUint32(offset);
    result.push({
      type: String.fromCharCode(...bytes.subarray(offset + 4, offset + 8)),
      start: offset,
      end: offset + size,
    });
    offset += size;
  }
  return result;
}

const CONTAINERS = new Set(['moov', 'trak', 'mdia', 'minf', 'stbl', 'edts', 'moof', 'traf']);

/** All boxes on a path such as "moov/trak/tkhd", depth first. */
function find(bytes: Uint8Array, path: string, within?: Box): Box[] {
  const [head, ...rest] = path.split('/');
  const level = within ? boxes(bytes, within.start + 8, within.end) : boxes(bytes);
  const matches = level.filter((box) => box.type === head);
  if (rest.length === 0) return matches;
  return matches.flatMap((box) =>
    CONTAINERS.has(box.type) ? find(bytes, rest.join('/'), box) : [],
  );
}

const one = (bytes: Uint8Array, path: string, within?: Box) => {
  const [box] = find(bytes, path, within);
  if (!box) throw new Error(`No ${path}`);
  return box;
};

const uint32At = (bytes: Uint8Array, offset: number) => view(bytes).getUint32(offset);

/** Movie duration in ms (mvhd version 0: timescale at +20, duration at +24). */
const movieDuration = (bytes: Uint8Array) => {
  const mvhd = one(bytes, 'moov/mvhd');
  return {
    timescale: uint32At(bytes, mvhd.start + 20),
    duration: uint32At(bytes, mvhd.start + 24),
  };
};

const handlerOf = (bytes: Uint8Array, trak: Box) =>
  String.fromCharCode(
    ...bytes.subarray(
      one(bytes, 'mdia/hdlr', trak).start + 16,
      one(bytes, 'mdia/hdlr', trak).start + 20,
    ),
  );

/** Sum of the payloads of all mdat boxes, in file order. */
const mediaPayload = (bytes: Uint8Array) =>
  Buffer.concat(find(bytes, 'mdat').map((box) => bytes.subarray(box.start + 8, box.end)));

const sample = () => {
  const { init, fragment } = fragmentedMp4Sample();
  return new Uint8Array(Buffer.concat([init, fragment]));
};

describe('flattenFragmentedMp4', () => {
  it('turns fragments into one movie header with sample tables and one media box', () => {
    const fragmented = sample();
    const flat = flattenFragmentedMp4(fragmented);

    expect(mp4BoxTypes(fragmented)).toContain('moof');
    expect(mp4BoxTypes(flat)).toEqual(['ftyp', 'moov', 'mdat']);
    for (const trak of find(flat, 'moov/trak')) {
      for (const table of ['stts', 'stsc', 'stsz', 'stco']) {
        expect(find(flat, `mdia/minf/stbl/${table}`, trak)).toHaveLength(1);
      }
    }
    expect(find(flat, 'moov/mvex')).toHaveLength(0);
  });

  it('states the real duration instead of "unknown"', () => {
    const flat = flattenFragmentedMp4(sample());
    const { timescale, duration } = movieDuration(flat);

    // The fixture is the head of a segment: a fraction of a second, not 0xFFFFFFFF ticks.
    expect(timescale).toBe(1000);
    expect(duration).toBeGreaterThan(0);
    expect(duration).toBeLessThan(5000);
    const trackDurations = find(flat, 'moov/trak').map((trak) =>
      uint32At(flat, one(flat, 'tkhd', trak).start + 28),
    );
    expect(duration).toBe(Math.max(...trackDurations));
  });

  it('copies every sample as it is, video first, and points the tables at them', () => {
    const fragmented = sample();
    const flat = flattenFragmentedMp4(fragmented);
    const mdat = one(flat, 'mdat');

    expect(mediaPayload(flat).byteLength).toBe(mediaPayload(fragmented).byteLength);
    const traks = find(flat, 'moov/trak');
    expect(traks.map((trak) => handlerOf(flat, trak))).toEqual(['vide', 'soun']);

    let expectedOffset = mdat.start + 8;
    for (const trak of traks) {
      const stco = one(flat, 'mdia/minf/stbl/stco', trak);
      const stsz = one(flat, 'mdia/minf/stbl/stsz', trak);
      expect(uint32At(flat, stco.start + 16)).toBe(expectedOffset);
      const count = uint32At(flat, stsz.start + 16);
      for (let i = 0; i < count; i += 1) expectedOffset += uint32At(flat, stsz.start + 20 + i * 4);
    }
    expect(expectedOffset).toBe(mdat.end);
  });

  it('marks the key frames of the video', () => {
    const flat = flattenFragmentedMp4(sample());
    const [video] = find(flat, 'moov/trak');
    if (!video) throw new Error('No video track');
    const stss = one(flat, 'mdia/minf/stbl/stss', video);

    expect(uint32At(flat, stss.start + 12)).toBeGreaterThan(0);
    expect(uint32At(flat, stss.start + 16)).toBe(1);
  });

  /** The empty edit that delays a track, in ms, or null when it starts with the movie. */
  const delayOf = (flat: Uint8Array, handler: string) => {
    const trak = find(flat, 'moov/trak').find(
      (candidate) => handlerOf(flat, candidate) === handler,
    );
    if (!trak) throw new Error(`No ${handler} track`);
    const [elst] = find(flat, 'edts/elst', trak);
    if (!elst) return null;
    expect(uint32At(flat, elst.start + 12)).toBe(2);
    expect(uint32At(flat, elst.start + 20)).toBe(0xffffffff); // media_time -1: an empty edit
    return uint32At(flat, elst.start + 16);
  };

  it('keeps audio in sync when it starts later than the video', () => {
    // In this WB segment the first audio frame comes 2274 / 44100 s ≈ 52 ms after the video.
    const flat = flattenFragmentedMp4(sample());

    expect(delayOf(flat, 'vide')).toBeNull();
    expect(delayOf(flat, 'soun')).toBe(52);
  });

  it('follows the decode times of the fragments', () => {
    const bytes = sample();
    // Move the audio fragment 100 ms later still (tfdt version 1: a 64-bit time at +12).
    const audioTrak = find(bytes, 'moov/trak').find((trak) => handlerOf(bytes, trak) === 'soun');
    if (!audioTrak) throw new Error('No audio track');
    const audioTrackId = uint32At(bytes, one(bytes, 'tkhd', audioTrak).start + 20);
    const timescale = uint32At(bytes, one(bytes, 'mdia/mdhd', audioTrak).start + 20);
    const audio = find(bytes, 'moof/traf').find(
      (traf) => uint32At(bytes, one(bytes, 'tfhd', traf).start + 12) === audioTrackId,
    );
    if (!audio) throw new Error('No audio fragment');
    const tfdt = one(bytes, 'tfdt', audio);
    expect(bytes[tfdt.start + 8]).toBe(1);
    view(bytes).setUint32(tfdt.start + 16, uint32At(bytes, tfdt.start + 16) + timescale / 10);

    expect(delayOf(flattenFragmentedMp4(bytes), 'soun')).toBe(152);
  });

  it('rejects data that is not an MP4', () => {
    expect(() => flattenFragmentedMp4(new Uint8Array(64))).toThrow(/Malformed MP4|no moov/);
  });
});
