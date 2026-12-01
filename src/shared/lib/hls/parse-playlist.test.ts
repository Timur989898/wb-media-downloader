import { describe, expect, it } from 'vitest';

// Recorded from WB for product 604174866.
import wbPlaylist from './__fixtures__/wb-604174866-1440p.m3u8?raw';
import { parsePlaylist, UnsupportedPlaylistError } from './parse-playlist';

const BASE = 'https://videonme-basket-10.wbbasket.ru/vol114/part60417/604174866/hls/1440p/';
const PLAYLIST_URL = `${BASE}index.m3u8`;

const playlist = (...lines: string[]) => ['#EXTM3U', ...lines].join('\n');

describe('parsePlaylist', () => {
  it('reads WB video segments with absolute URLs and the total duration', () => {
    const result = parsePlaylist(wbPlaylist, PLAYLIST_URL);

    expect(result).toEqual({
      kind: 'media',
      initSegmentUrl: null,
      segments: [
        { url: `${BASE}1.ts`, duration: 4.433 },
        { url: `${BASE}2.ts`, duration: 2.6 },
        { url: `${BASE}3.ts`, duration: 2.866 },
        { url: `${BASE}4.ts`, duration: 1.533 },
      ],
      duration: expect.closeTo(11.432, 3) as number,
    });
  });

  it('reads the init segment of fMP4 streams', () => {
    const result = parsePlaylist(
      playlist('#EXT-X-MAP:URI="init.mp4"', '#EXTINF:4,', 'seg-1.m4s', '#EXT-X-ENDLIST'),
      PLAYLIST_URL,
    );

    expect(result).toMatchObject({ kind: 'media', initSegmentUrl: `${BASE}init.mp4` });
  });

  it('lists master playlist variants from the highest bandwidth', () => {
    const result = parsePlaylist(
      playlist(
        '#EXT-X-STREAM-INF:BANDWIDTH=800000,RESOLUTION=640x360',
        '360p/index.m3u8',
        '#EXT-X-STREAM-INF:BANDWIDTH=6000000,RESOLUTION=2560x1440,CODECS="avc1.640033,mp4a.40.2"',
        '1440p/index.m3u8',
      ),
      `${BASE}../master.m3u8`,
    );

    expect(result).toEqual({
      kind: 'master',
      variants: [
        { url: `${BASE}index.m3u8`, bandwidth: 6000000, resolution: '2560x1440' },
        {
          url: 'https://videonme-basket-10.wbbasket.ru/vol114/part60417/604174866/hls/360p/index.m3u8',
          bandwidth: 800000,
          resolution: '640x360',
        },
      ],
    });
  });

  it.each([
    ['not a playlist', '<html>Not found</html>'],
    [
      'encrypted',
      playlist('#EXT-X-KEY:METHOD=AES-128,URI="key"', '#EXTINF:4,', '1.ts', '#EXT-X-ENDLIST'),
    ],
    ['byte ranges', playlist('#EXTINF:4,', '#EXT-X-BYTERANGE:1000@0', 'all.ts', '#EXT-X-ENDLIST')],
    ['an unfinished live stream', playlist('#EXTINF:4,', '1.ts')],
    ['empty', playlist('#EXT-X-ENDLIST')],
  ])('rejects %s', (_, text) => {
    expect(() => parsePlaylist(text, PLAYLIST_URL)).toThrow(UnsupportedPlaylistError);
  });

  it('accepts an explicitly unencrypted stream', () => {
    const result = parsePlaylist(
      playlist('#EXT-X-KEY:METHOD=NONE', '#EXTINF:4,', '1.ts', '#EXT-X-ENDLIST'),
      PLAYLIST_URL,
    );

    expect(result.kind).toBe('media');
  });
});
