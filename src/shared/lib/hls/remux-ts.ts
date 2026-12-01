// Only the transmuxer: the package entry also pulls in FLV, caption and inspector tools.
import { Transmuxer } from 'mux.js/es/mp4/transmuxer.js';

const concat = (chunks: readonly Uint8Array[]) => {
  const result = new Uint8Array(chunks.reduce((size, chunk) => size + chunk.byteLength, 0));
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return result;
};

/**
 * Repackages MPEG-TS segments (H.264 + AAC) into one fragmented MP4 without re-encoding: the
 * original quality, at a fraction of the cost. The output (ftyp/moov, then moof/mdat fragments)
 * plays in browsers and common players.
 */
export function remuxTsToMp4(segments: readonly Uint8Array[]) {
  const transmuxer = new Transmuxer();
  // Typed via `as`: TS doesn't see the assignment in the callback and would narrow it to null.
  let initSegment = null as Uint8Array | null;
  const fragments: Uint8Array[] = [];

  transmuxer.on('data', (segment) => {
    initSegment ??= segment.initSegment;
    fragments.push(segment.data);
  });
  for (const segment of segments) {
    transmuxer.push(segment);
  }
  transmuxer.flush();

  if (!initSegment) {
    throw new Error('No audio or video found in the stream');
  }
  return concat([initSegment, ...fragments]);
}
