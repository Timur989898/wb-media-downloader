// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';

import type { BlobStore } from '@/shared/lib/download';
import { fragmentedMp4Sample, mockFetch, mp4BoxTypes, streamedResponse } from '@/shared/lib/test';

import type { Product } from './types';
import { getVideoInfo, loadProductVideo, VideoUnavailableError } from './video';

const HLS = 'https://videonme-basket-10.wbbasket.ru/vol114/part60417/604174866/hls';

const product = (
  video: Product['video'] = {
    sources: ['1440p', '1080p', '720p'].map((quality) => ({
      quality,
      playlistUrl: `${HLS}/${quality}/index.m3u8`,
    })),
  },
): Product => ({
  source: 'wb',
  article: 604174866,
  title: null,
  brand: null,
  photos: [],
  version: '1',
  video,
});

const tsPlaylist = ['#EXTM3U', '#EXTINF:4,', '1.ts', '#EXTINF:2,', '2.ts', '#EXT-X-ENDLIST'].join(
  '\n',
);

/** Concatenates the segments so tests can check what reached the remuxer, in which order. */
const fakeRemux = vi.fn((segments: ArrayBuffer[]) =>
  Promise.resolve(new Blob(segments, { type: 'video/mp4' })),
);

const memoryStore = (): BlobStore => {
  const map = new Map<string, Blob>();
  return {
    get: (key) => Promise.resolve(map.get(key)),
    set: (key, blob) => Promise.resolve(map.set(key, blob)),
  };
};

/** 1440p isn't encoded for this video; 1080p is. */
const serveVideo = (playlist = tsPlaylist) =>
  mockFetch((url) => {
    if (url.includes('/1440p/')) return new Response(null, { status: 404 });
    if (url.endsWith('index.m3u8')) return new Response(playlist);
    return streamedResponse([`[${url.split('/').pop() ?? ''}]`]);
  });

describe('loadProductVideo', () => {
  it('downloads the best available quality and remuxes the segments in order', async () => {
    serveVideo();
    const phases: string[] = [];

    const video = await loadProductVideo(product(), {
      remux: fakeRemux,
      onProgress: (progress) => phases.push(progress.phase),
    });

    expect(video).toMatchObject({
      fileName: '604174866_1080p.mp4',
      quality: '1080p',
      fromCache: false,
    });
    await expect(video.file.text()).resolves.toBe('[1.ts][2.ts]');
    expect(phases[0]).toBe('preparing');
    expect(phases).toContain('downloading');
    expect(phases.at(-1)).toBe('processing');
  });

  it('treats an HTML page instead of a playlist as a missing quality', async () => {
    mockFetch((url) => {
      if (url.includes('/1440p/')) {
        return new Response('<!doctype html>', { headers: { 'content-type': 'text/html' } });
      }
      if (url.endsWith('index.m3u8')) return new Response(tsPlaylist);
      return streamedResponse(['x']);
    });

    const video = await loadProductVideo(product(), { remux: fakeRemux });

    expect(video.quality).toBe('1080p');
  });

  it('reuses the cached file while the playlist is unchanged, refetching after it changes', async () => {
    const cache = memoryStore();
    const fetchMock = serveVideo();

    await loadProductVideo(product(), { remux: fakeRemux, cache });
    const again = await loadProductVideo(product(), { remux: fakeRemux, cache });

    expect(again.fromCache).toBe(true);
    expect(fetchMock.requestedUrls().filter((url) => url.endsWith('.ts'))).toHaveLength(2);

    serveVideo(tsPlaylist.replace('2.ts', '2-reuploaded.ts'));
    const reuploaded = await loadProductVideo(product(), { remux: fakeRemux, cache });
    expect(reuploaded.fromCache).toBe(false);
  });

  it('assembles fMP4 streams into a regular MP4 without remuxing', async () => {
    const { init, fragment } = fragmentedMp4Sample();
    mockFetch((url) => {
      if (url.includes('/1440p/')) return new Response(null, { status: 404 });
      if (url.endsWith('index.m3u8')) {
        return new Response(
          ['#EXTM3U', '#EXT-X-MAP:URI="init.mp4"', '#EXTINF:4,', 'a.m4s', '#EXT-X-ENDLIST'].join(
            '\n',
          ),
        );
      }
      return streamedResponse([url.endsWith('init.mp4') ? init : fragment]);
    });
    fakeRemux.mockClear();

    const video = await loadProductVideo(product(), { remux: fakeRemux });

    const bytes = new Uint8Array(await video.file.arrayBuffer());
    expect(mp4BoxTypes(bytes)).toEqual(['ftyp', 'moov', 'mdat']);
    expect(video.file.type).toBe('video/mp4');
    expect(fakeRemux).not.toHaveBeenCalled();
  });

  it('fails when a segment is missing instead of saving a broken video', async () => {
    mockFetch((url) => {
      if (url.endsWith('index.m3u8')) return new Response(tsPlaylist);
      return url.endsWith('2.ts') ? new Response(null, { status: 404 }) : streamedResponse(['x']);
    });

    await expect(loadProductVideo(product(), { remux: fakeRemux })).rejects.toMatchObject({
      name: 'HttpError',
      status: 404,
    });
  });

  it('reports a missing video clearly', async () => {
    mockFetch(() => new Response(null, { status: 404 }));

    await expect(loadProductVideo(product(null))).rejects.toBeInstanceOf(VideoUnavailableError);
    await expect(loadProductVideo(product(), { remux: fakeRemux })).rejects.toBeInstanceOf(
      VideoUnavailableError,
    );
  });
});

describe('getVideoInfo', () => {
  it('reads the best available quality and the length from the playlist alone', async () => {
    const fetchMock = serveVideo();

    await expect(getVideoInfo(product())).resolves.toEqual({ quality: '1080p', duration: 6 });
    expect(fetchMock.requestedUrls().some((url) => url.endsWith('.ts'))).toBe(false);
  });
});
