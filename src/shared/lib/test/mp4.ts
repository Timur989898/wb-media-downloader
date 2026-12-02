import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Transmuxer } from 'mux.js/es/mp4/transmuxer.js';

// A path, not `new URL(…, import.meta.url)`: under jsdom the global URL isn't Node's.
const FIXTURE = join(
  dirname(fileURLToPath(import.meta.url)),
  '../hls/__fixtures__/wb-604174866-segment-head.mpegts',
);

/** The first 260 KB of a WB 1440p segment: a key frame plus audio. */
export const wbSegmentSample = () => new Uint8Array(readFileSync(FIXTURE));

/** A real fragmented MP4, as an fMP4 HLS stream serves it: an init segment and one fragment. */
export function fragmentedMp4Sample() {
  const transmuxer = new Transmuxer();
  let init = null as Uint8Array<ArrayBuffer> | null;
  const fragments: Uint8Array<ArrayBuffer>[] = [];
  transmuxer.on('data', (segment) => {
    init ??= segment.initSegment;
    fragments.push(segment.data);
  });
  transmuxer.push(wbSegmentSample());
  transmuxer.flush();
  if (!init) throw new Error('The fixture has no stream');
  return { init, fragment: new Uint8Array(Buffer.concat(fragments)) };
}

/** Top-level MP4 box types in order. */
export function mp4BoxTypes(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const types: string[] = [];
  for (let offset = 0; offset + 8 <= bytes.byteLength;) {
    const size = view.getUint32(offset);
    types.push(String.fromCharCode(...bytes.subarray(offset + 4, offset + 8)));
    if (size < 8) break;
    offset += size;
  }
  return types;
}
