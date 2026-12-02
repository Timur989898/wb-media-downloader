/**
 * Turns a fragmented MP4 (init segment + moof/mdat fragments, as produced by mux.js or served
 * as fMP4 HLS) into a regular MP4: one moov with complete sample tables, then one mdat.
 *
 * Why: a fragmented file leaves the duration in its headers "unknown" (0xFFFFFFFF). Chrome works
 * it out from the fragments, but AVFoundation (Safari, QuickTime, iOS Photos) trusts the header
 * and shows a day-long timeline and a black picture. A regular MP4 plays everywhere. No
 * re-encoding: samples are copied as they are.
 */

type Box = { type: string; start: number; end: number; headerSize: number };

type Sample = {
  offset: number;
  size: number;
  duration: number;
  sync: boolean;
  compositionOffset: number;
};

type Track = {
  id: number;
  timescale: number;
  isAudio: boolean;
  /** Width and height from the original tkhd (16.16 fixed point), copied as they are. */
  dimensions: Uint8Array;
  handler: Uint8Array;
  mediaHeader: Uint8Array;
  dataInformation: Uint8Array;
  sampleDescription: Uint8Array;
  /** Fallbacks from mvex/trex for fields that fragments leave out. */
  defaults: { duration: number; size: number; flags: number };
  /** Decode time of the first sample (tfdt of the first fragment), in the track timescale. */
  startTime: number | null;
  samples: Sample[];
};

const MOVIE_TIMESCALE = 1000;

const readUint32 = (bytes: Uint8Array, offset: number) =>
  ((bytes[offset] ?? 0) * 2 ** 24 +
    (((bytes[offset + 1] ?? 0) << 16) |
      ((bytes[offset + 2] ?? 0) << 8) |
      (bytes[offset + 3] ?? 0))) >>>
  0;

const readInt32 = (bytes: Uint8Array, offset: number) => readUint32(bytes, offset) | 0;

const readType = (bytes: Uint8Array, offset: number) =>
  String.fromCharCode(...bytes.subarray(offset, offset + 4));

function* readBoxes(bytes: Uint8Array, start: number, end: number): Generator<Box> {
  let offset = start;
  while (offset + 8 <= end) {
    let size = readUint32(bytes, offset);
    const type = readType(bytes, offset + 4);
    let headerSize = 8;
    if (size === 1) {
      size = readUint32(bytes, offset + 8) * 2 ** 32 + readUint32(bytes, offset + 12);
      headerSize = 16;
    } else if (size === 0) {
      size = end - offset;
    }
    if (size < headerSize || offset + size > end) {
      throw new Error(`Malformed MP4: box "${type}" at ${offset}`);
    }
    yield { type, start: offset, end: offset + size, headerSize };
    offset += size;
  }
}

const childrenOf = (bytes: Uint8Array, box: Box) => [
  ...readBoxes(bytes, box.start + box.headerSize, box.end),
];

function child(bytes: Uint8Array, box: Box, type: string) {
  const found = childrenOf(bytes, box).find((candidate) => candidate.type === type);
  if (!found) throw new Error(`Malformed MP4: "${box.type}" has no "${type}"`);
  return found;
}

/** Offset of a full box's payload, past its version and flags. */
const payload = (box: Box) => box.start + box.headerSize + 4;

function readTrackDefaults(bytes: Uint8Array, moov: Box) {
  const defaults = new Map<number, Track['defaults']>();
  const mvex = childrenOf(bytes, moov).find((box) => box.type === 'mvex');
  for (const trex of mvex ? childrenOf(bytes, mvex).filter((box) => box.type === 'trex') : []) {
    const at = payload(trex);
    defaults.set(readUint32(bytes, at), {
      duration: readUint32(bytes, at + 8),
      size: readUint32(bytes, at + 12),
      flags: readUint32(bytes, at + 16),
    });
  }
  return defaults;
}

function readTracks(bytes: Uint8Array, moov: Box) {
  const trackDefaults = readTrackDefaults(bytes, moov);
  return childrenOf(bytes, moov)
    .filter((box) => box.type === 'trak')
    .map((trak): Track => {
      const tkhd = child(bytes, trak, 'tkhd');
      const mdia = child(bytes, trak, 'mdia');
      const mdhd = child(bytes, mdia, 'mdhd');
      const hdlr = child(bytes, mdia, 'hdlr');
      const minf = child(bytes, mdia, 'minf');
      const stbl = child(bytes, minf, 'stbl');
      const isAudio = readType(bytes, payload(hdlr) + 4) === 'soun';
      const mediaHeader = child(bytes, minf, isAudio ? 'smhd' : 'vmhd');
      const tkhdVersion = bytes[tkhd.start + tkhd.headerSize];
      const mdhdVersion = bytes[mdhd.start + mdhd.headerSize];
      const id = readUint32(bytes, payload(tkhd) + (tkhdVersion === 1 ? 16 : 8));

      return {
        id,
        timescale: readUint32(bytes, payload(mdhd) + (mdhdVersion === 1 ? 16 : 8)),
        isAudio,
        dimensions: bytes.slice(tkhd.end - 8, tkhd.end),
        handler: bytes.slice(hdlr.start, hdlr.end),
        mediaHeader: bytes.slice(mediaHeader.start, mediaHeader.end),
        dataInformation: (() => {
          const dinf = child(bytes, minf, 'dinf');
          return bytes.slice(dinf.start, dinf.end);
        })(),
        sampleDescription: (() => {
          const stsd = child(bytes, stbl, 'stsd');
          return bytes.slice(stsd.start, stsd.end);
        })(),
        defaults: trackDefaults.get(id) ?? { duration: 0, size: 0, flags: 0 },
        startTime: null,
        samples: [],
      };
    });
}

/** Collects the samples of one track fragment (traf) into its track. */
function readTrackFragment(bytes: Uint8Array, traf: Box, moof: Box, tracks: Map<number, Track>) {
  const tfhd = child(bytes, traf, 'tfhd');
  const tfhdFlags = readUint32(bytes, tfhd.start + tfhd.headerSize) & 0xffffff;
  let cursor = payload(tfhd);
  const track = tracks.get(readUint32(bytes, cursor));
  if (!track) throw new Error('Malformed MP4: a fragment refers to an unknown track');
  cursor += 4;

  let baseOffset = moof.start;
  if (tfhdFlags & 0x1) {
    baseOffset = readUint32(bytes, cursor) * 2 ** 32 + readUint32(bytes, cursor + 4);
    cursor += 8;
  }
  if (tfhdFlags & 0x2) cursor += 4;
  let { duration: defaultDuration, size: defaultSize, flags: defaultFlags } = track.defaults;
  if (tfhdFlags & 0x8) {
    defaultDuration = readUint32(bytes, cursor);
    cursor += 4;
  }
  if (tfhdFlags & 0x10) {
    defaultSize = readUint32(bytes, cursor);
    cursor += 4;
  }
  if (tfhdFlags & 0x20) defaultFlags = readUint32(bytes, cursor);

  const tfdt = childrenOf(bytes, traf).find((box) => box.type === 'tfdt');
  if (tfdt && track.startTime === null) {
    const at = payload(tfdt);
    track.startTime =
      bytes[tfdt.start + tfdt.headerSize] === 1
        ? readUint32(bytes, at) * 2 ** 32 + readUint32(bytes, at + 4)
        : readUint32(bytes, at);
  }

  // Without its own data offset, a run continues where the previous one ended.
  let nextDataOffset = baseOffset;
  for (const trun of childrenOf(bytes, traf).filter((box) => box.type === 'trun')) {
    const version = bytes[trun.start + trun.headerSize];
    const flags = readUint32(bytes, trun.start + trun.headerSize) & 0xffffff;
    let position = payload(trun);
    const count = readUint32(bytes, position);
    position += 4;
    let dataOffset = nextDataOffset;
    if (flags & 0x1) {
      dataOffset = baseOffset + readInt32(bytes, position);
      position += 4;
    }
    let firstFlags: number | null = null;
    if (flags & 0x4) {
      firstFlags = readUint32(bytes, position);
      position += 4;
    }

    for (let i = 0; i < count; i += 1) {
      let duration = defaultDuration;
      let size = defaultSize;
      let sampleFlags = i === 0 && firstFlags !== null ? firstFlags : defaultFlags;
      let compositionOffset = 0;
      if (flags & 0x100) {
        duration = readUint32(bytes, position);
        position += 4;
      }
      if (flags & 0x200) {
        size = readUint32(bytes, position);
        position += 4;
      }
      if (flags & 0x400) {
        sampleFlags = readUint32(bytes, position);
        position += 4;
      }
      if (flags & 0x800) {
        compositionOffset =
          version === 1 ? readInt32(bytes, position) : readUint32(bytes, position);
        position += 4;
      }
      // sample_is_non_sync_sample; audio samples are all sync.
      const sync = track.isAudio || ((sampleFlags >>> 16) & 0x1) === 0;
      track.samples.push({ offset: dataOffset, size, duration, sync, compositionOffset });
      dataOffset += size;
    }
    nextDataOffset = dataOffset;
  }
}

// --- writing ---------------------------------------------------------------------------------

const uint32 = (value: number) => [
  (value >>> 24) & 0xff,
  (value >>> 16) & 0xff,
  (value >>> 8) & 0xff,
  value & 0xff,
];
const uint16 = (value: number) => [(value >>> 8) & 0xff, value & 0xff];
/** Box types and brands: four ASCII characters. */
const ascii = (text: string) => Array.from({ length: text.length }, (_, i) => text.charCodeAt(i));

const concat = (chunks: readonly Uint8Array[]): Uint8Array<ArrayBuffer> => {
  const result = new Uint8Array(chunks.reduce((size, chunk) => size + chunk.byteLength, 0));
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return result;
};

function box(type: string, ...parts: (Uint8Array | number[])[]) {
  const content = concat(
    parts.map((part) => (part instanceof Uint8Array ? part : Uint8Array.from(part))),
  );
  return concat([Uint8Array.from([...uint32(content.byteLength + 8), ...ascii(type)]), content]);
}

const fullBox = (
  type: string,
  version: number,
  flags: number,
  ...parts: (Uint8Array | number[])[]
) => box(type, [version, (flags >>> 16) & 0xff, (flags >>> 8) & 0xff, flags & 0xff], ...parts);

const IDENTITY_MATRIX = [0x00010000, 0, 0, 0, 0x00010000, 0, 0, 0, 0x40000000].flatMap(uint32);

/** Run-length encoded values, as stts and ctts store them. */
function runs(values: number[]) {
  const result: [count: number, value: number][] = [];
  for (const value of values) {
    const last = result.at(-1);
    if (last?.[1] === value) last[0] += 1;
    else result.push([1, value]);
  }
  return result;
}

const trackDuration = (track: Track) =>
  track.samples.reduce((sum, sample) => sum + sample.duration, 0);
const toMovieTime = (track: Track) =>
  Math.round((trackDuration(track) * MOVIE_TIMESCALE) / track.timescale);

function sampleTable(track: Track, chunkOffset: number) {
  const { samples } = track;
  const timeToSample = runs(samples.map((sample) => sample.duration));
  const compositionOffsets = runs(samples.map((sample) => sample.compositionOffset));
  const hasCompositionOffsets = samples.some((sample) => sample.compositionOffset !== 0);
  // Version 1 stores signed offsets.
  const cttsVersion = samples.some((sample) => sample.compositionOffset < 0) ? 1 : 0;
  const syncSamples = samples.flatMap((sample, index) => (sample.sync ? [index + 1] : []));

  return box(
    'stbl',
    track.sampleDescription,
    fullBox(
      'stts',
      0,
      0,
      uint32(timeToSample.length),
      timeToSample.flatMap(([n, d]) => [...uint32(n), ...uint32(d)]),
    ),
    ...(hasCompositionOffsets
      ? [
          fullBox(
            'ctts',
            cttsVersion,
            0,
            uint32(compositionOffsets.length),
            compositionOffsets.flatMap(([n, o]) => [...uint32(n), ...uint32(o)]),
          ),
        ]
      : []),
    // No stss means every sample is a sync sample, which is right for audio.
    ...(track.isAudio
      ? []
      : [fullBox('stss', 0, 0, uint32(syncSamples.length), syncSamples.flatMap(uint32))]),
    // One chunk per track holding all its samples.
    fullBox('stsc', 0, 0, uint32(1), uint32(1), uint32(samples.length), uint32(1)),
    fullBox(
      'stsz',
      0,
      0,
      uint32(0),
      uint32(samples.length),
      samples.flatMap((sample) => uint32(sample.size)),
    ),
    fullBox('stco', 0, 0, uint32(1), uint32(chunkOffset)),
  );
}

/**
 * Keeps audio and video in sync when one starts later than the other in the source: an empty
 * edit delays that track by the difference, as the fragments' decode times did.
 */
function editList(delay: number, track: Track) {
  if (delay <= 0) return [];
  return [
    box(
      'edts',
      fullBox(
        'elst',
        0,
        0,
        uint32(2),
        [...uint32(delay), ...uint32(0xffffffff), ...uint16(1), ...uint16(0)],
        [...uint32(toMovieTime(track)), ...uint32(0), ...uint16(1), ...uint16(0)],
      ),
    ),
  ];
}

function trackBox(track: Track, chunkOffset: number, delay: number) {
  return box(
    'trak',
    fullBox(
      'tkhd',
      0,
      0x000003, // enabled, in movie
      uint32(0),
      uint32(0),
      uint32(track.id),
      uint32(0),
      uint32(delay + toMovieTime(track)),
      new Uint8Array(8),
      uint16(0), // layer
      uint16(0), // alternate group
      uint16(track.isAudio ? 0x0100 : 0),
      uint16(0),
      IDENTITY_MATRIX,
      track.dimensions,
    ),
    ...editList(delay, track),
    box(
      'mdia',
      fullBox(
        'mdhd',
        0,
        0,
        uint32(0),
        uint32(0),
        uint32(track.timescale),
        uint32(trackDuration(track)),
        uint16(0x55c4),
        uint16(0),
      ),
      track.handler,
      box('minf', track.mediaHeader, track.dataInformation, sampleTable(track, chunkOffset)),
    ),
  );
}

function movieBox(tracks: Track[], chunkOffsets: number[]) {
  const starts = tracks.map((track) => (track.startTime ?? 0) / track.timescale);
  const earliest = Math.min(...starts);
  const delays = starts.map((start) => Math.round((start - earliest) * MOVIE_TIMESCALE));
  return box(
    'moov',
    fullBox(
      'mvhd',
      0,
      0,
      uint32(0),
      uint32(0),
      uint32(MOVIE_TIMESCALE),
      uint32(Math.max(...tracks.map((track, index) => (delays[index] ?? 0) + toMovieTime(track)))),
      uint32(0x00010000), // rate 1.0
      uint16(0x0100), // volume 1.0
      new Uint8Array(10),
      IDENTITY_MATRIX,
      new Uint8Array(24),
      uint32(Math.max(...tracks.map((track) => track.id)) + 1),
    ),
    ...tracks.map((track, index) => trackBox(track, chunkOffsets[index] ?? 0, delays[index] ?? 0)),
  );
}

export function flattenFragmentedMp4(bytes: Uint8Array): Uint8Array<ArrayBuffer> {
  const top = [...readBoxes(bytes, 0, bytes.length)];
  const moov = top.find((candidate) => candidate.type === 'moov');
  if (!moov) throw new Error('Malformed MP4: no moov');

  const tracks = readTracks(bytes, moov);
  const byId = new Map(tracks.map((track) => [track.id, track]));
  for (const moof of top.filter((candidate) => candidate.type === 'moof')) {
    for (const traf of childrenOf(bytes, moof).filter((candidate) => candidate.type === 'traf')) {
      readTrackFragment(bytes, traf, moof, byId);
    }
  }

  const withSamples = tracks.filter((track) => track.samples.length > 0);
  if (withSamples.length === 0) throw new Error('No audio or video found in the stream');

  const fileType = box(
    'ftyp',
    ascii('isom'),
    uint32(0x200),
    ascii('isom'),
    ascii('iso2'),
    ascii('avc1'),
    ascii('mp41'),
  );
  // Offsets depend on the moov size, which doesn't depend on the offset values: measure first.
  const moovSize = movieBox(
    withSamples,
    withSamples.map(() => 0),
  ).byteLength;
  const mdatHeaderSize = 8;
  let offset = fileType.byteLength + moovSize + mdatHeaderSize;
  const chunkOffsets = withSamples.map((track) => {
    const chunkOffset = offset;
    offset += track.samples.reduce((sum, sample) => sum + sample.size, 0);
    return chunkOffset;
  });

  // stco and the mdat header are 32-bit; product videos are tens of megabytes.
  if (offset > 0xffffffff) throw new Error('The video is too large to assemble');

  const mediaData = withSamples.flatMap((track) =>
    track.samples.map((sample) => bytes.subarray(sample.offset, sample.offset + sample.size)),
  );
  return concat([fileType, movieBox(withSamples, chunkOffsets), box('mdat', concat(mediaData))]);
}
