export type MediaSegment = {
  url: string;
  /** Seconds. */
  duration: number;
};

export type MediaPlaylist = {
  kind: 'media';
  /** fMP4 initialization segment (#EXT-X-MAP); null for MPEG-TS streams. */
  initSegmentUrl: string | null;
  segments: MediaSegment[];
  /** Seconds. */
  duration: number;
};

export type MasterPlaylist = {
  kind: 'master';
  /** Highest bandwidth first. */
  variants: { url: string; bandwidth: number; resolution: string | null }[];
};

export class UnsupportedPlaylistError extends Error {
  override readonly name = 'UnsupportedPlaylistError';
}

/** `KEY=value,KEY="quoted, value"` → { KEY: 'value', … } */
const parseAttributes = (list: string) =>
  Object.fromEntries(
    [...list.matchAll(/([A-Z0-9-]+)=("[^"]*"|[^,]*)/g)].map(([, key = '', value = '']) => [
      key,
      value.replace(/^"|"$/g, ''),
    ]),
  );

const tagValue = (line: string) => line.slice(line.indexOf(':') + 1);

/**
 * Parses an HLS playlist enough to download a VOD stream. Anything the downloader can't turn
 * into a correct file (encryption, byte ranges, unfinished live streams) is rejected explicitly
 * rather than producing a broken video.
 */
export function parsePlaylist(text: string, playlistUrl: string): MediaPlaylist | MasterPlaylist {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines[0] !== '#EXTM3U') {
    throw new UnsupportedPlaylistError('Not an HLS playlist');
  }

  const resolve = (uri: string) => new URL(uri, playlistUrl).href;
  const variants: MasterPlaylist['variants'] = [];
  const segments: MediaSegment[] = [];
  let initSegmentUrl: string | null = null;
  let segmentDuration = 0;
  let variant: { bandwidth: number; resolution: string | null } | null = null;
  let hasEnd = false;

  for (const line of lines.slice(1)) {
    if (line.startsWith('#EXT-X-STREAM-INF:')) {
      const attributes = parseAttributes(tagValue(line));
      variant = {
        bandwidth: Number(attributes.BANDWIDTH) || 0,
        resolution: attributes.RESOLUTION ?? null,
      };
    } else if (line.startsWith('#EXTINF:')) {
      segmentDuration = Number.parseFloat(tagValue(line)) || 0;
    } else if (line.startsWith('#EXT-X-KEY:')) {
      const { METHOD } = parseAttributes(tagValue(line));
      if (METHOD && METHOD !== 'NONE') {
        throw new UnsupportedPlaylistError('Encrypted streams are not supported');
      }
    } else if (line.startsWith('#EXT-X-MAP:')) {
      const { URI, BYTERANGE } = parseAttributes(tagValue(line));
      if (!URI || BYTERANGE) throw new UnsupportedPlaylistError('Unsupported #EXT-X-MAP');
      initSegmentUrl = resolve(URI);
    } else if (line.startsWith('#EXT-X-BYTERANGE')) {
      throw new UnsupportedPlaylistError('Byte-range segments are not supported');
    } else if (line === '#EXT-X-ENDLIST') {
      hasEnd = true;
    } else if (!line.startsWith('#')) {
      if (variant) {
        variants.push({ url: resolve(line), ...variant });
        variant = null;
      } else {
        segments.push({ url: resolve(line), duration: segmentDuration });
        segmentDuration = 0;
      }
    }
  }

  if (variants.length > 0) {
    return { kind: 'master', variants: variants.sort((a, b) => b.bandwidth - a.bandwidth) };
  }
  if (segments.length === 0) {
    throw new UnsupportedPlaylistError('The playlist has no segments');
  }
  if (!hasEnd) {
    throw new UnsupportedPlaylistError('Live streams are not supported');
  }

  return {
    kind: 'media',
    initSegmentUrl,
    segments,
    duration: segments.reduce((sum, segment) => sum + segment.duration, 0),
  };
}
