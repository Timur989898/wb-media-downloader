import { retry } from '@/shared/lib/async';
import {
  assertNotHtmlPage,
  type BlobStore,
  downloadFiles,
  fetchWithTimeout,
  HttpError,
  isRetryableError,
  isTimeoutError,
} from '@/shared/lib/download';
import { hashString } from '@/shared/lib/hash';
import {
  flattenFragmentedMp4Lazy,
  type MediaPlaylist,
  parsePlaylist,
  remuxTsToMp4InWorker,
  UnsupportedPlaylistError,
} from '@/shared/lib/hls';

import type { Product, ProductVideoSource } from './types';

export type VideoLoadProgress =
  | { phase: 'preparing' }
  | { phase: 'downloading'; fraction: number; loadedBytes: number }
  | { phase: 'processing' };

export class VideoUnavailableError extends Error {
  override readonly name = 'VideoUnavailableError';
}

export type VideoFile = {
  file: Blob;
  fileName: string;
  quality: string;
  fromCache: boolean;
};

type LoadVideoOptions = {
  signal?: AbortSignal | undefined;
  onProgress?: ((progress: VideoLoadProgress) => void) | undefined;
  cache?: BlobStore | undefined;
  /** MPEG-TS → MP4; injectable because workers aren't available in tests. */
  remux?: (segments: ArrayBuffer[], signal?: AbortSignal) => Promise<Blob>;
};

const PLAYLIST_TIMEOUT_MS = 8000;

async function fetchText(url: string, signal?: AbortSignal) {
  const response = await fetchWithTimeout(url, {
    timeoutMs: PLAYLIST_TIMEOUT_MS,
    signal,
    cache: 'no-cache',
  });
  if (!response.ok) throw new HttpError(response.status, url);
  assertNotHtmlPage(response, url);
  return response.text();
}

// A playlist that doesn't arrive in time means the CDN is unreachable: not worth retrying.
const fetchPlaylistText = (url: string, signal?: AbortSignal) =>
  retry(() => fetchText(url, signal), {
    retries: 2,
    signal,
    shouldRetry: (error) => isRetryableError(error) && !isTimeoutError(error),
  });

/** The best quality that exists: WB doesn't encode every quality for every video. */
async function resolvePlaylist(sources: readonly ProductVideoSource[], signal?: AbortSignal) {
  for (const { quality, playlistUrl } of sources) {
    let text: string;
    try {
      text = await fetchPlaylistText(playlistUrl, signal);
    } catch (error) {
      if (error instanceof HttpError && error.status === 404) continue;
      throw error;
    }

    const playlist = parsePlaylist(text, playlistUrl);
    if (playlist.kind === 'media') {
      return { playlist, quality, text };
    }

    const best = playlist.variants[0];
    if (!best) continue;
    const variantText = await fetchPlaylistText(best.url, signal);
    const variant = parsePlaylist(variantText, best.url);
    if (variant.kind !== 'media') {
      throw new UnsupportedPlaylistError('Nested master playlists are not supported');
    }
    return { playlist: variant, quality, text: text + variantText };
  }
  throw new VideoUnavailableError('No video quality is available');
}

const segmentUrls = (playlist: MediaPlaylist) => [
  ...(playlist.initSegmentUrl ? [playlist.initSegmentUrl] : []),
  ...playlist.segments.map((segment) => segment.url),
];

export type VideoInfo = {
  quality: string;
  /** Seconds. */
  duration: number;
};

/** Quality and length of the product video, from its playlist alone (a few hundred bytes). */
export async function getVideoInfo(product: Product, signal?: AbortSignal): Promise<VideoInfo> {
  if (!product.video) {
    throw new VideoUnavailableError('The product has no video');
  }
  const { playlist, quality } = await resolvePlaylist(product.video.sources, signal);
  return { quality, duration: playlist.duration };
}

/**
 * Part of the cache key, bumped when the assembled file changes for the same segments.
 * 2: a regular MP4 instead of a fragmented one, which Safari showed as a day long.
 */
const VIDEO_FILE_FORMAT = 2;

const concatBuffers = (buffers: readonly ArrayBuffer[]) => {
  const result = new Uint8Array(buffers.reduce((size, buffer) => size + buffer.byteLength, 0));
  let offset = 0;
  for (const buffer of buffers) {
    result.set(new Uint8Array(buffer), offset);
    offset += buffer.byteLength;
  }
  return result;
};

/** Loads the product video in the best available quality as a single MP4 file. */
export async function loadProductVideo(
  product: Product,
  { signal, onProgress, cache, remux = remuxTsToMp4InWorker }: LoadVideoOptions = {},
): Promise<VideoFile> {
  if (!product.video) {
    throw new VideoUnavailableError('The product has no video');
  }

  onProgress?.({ phase: 'preparing' });
  const { playlist, quality, text } = await resolvePlaylist(product.video.sources, signal);
  const fileName = `${product.article}_${quality}.mp4`;

  // The playlist lists the encoded segments, so its content identifies the resulting file:
  // an unchanged video is reused without downloading, a re-uploaded one gets a new entry.
  const cacheKey = `video:${VIDEO_FILE_FORMAT}:${product.source}:${product.article}:${hashString(text)}`;
  const cached = await cache?.get(cacheKey);
  if (cached) {
    return { file: cached, fileName, quality, fromCache: true };
  }

  const results = await downloadFiles(
    segmentUrls(playlist).map((url) => ({ urls: [url] as const })),
    {
      signal,
      concurrency: 4,
      retries: 3,
      // A video with a missing segment is useless: stop at the first failure.
      stopOnError: true,
      onProgress: ({ fraction, loadedBytes }) =>
        onProgress?.({ phase: 'downloading', fraction, loadedBytes }),
    },
  );
  const parts = results.map((result) => {
    if (result.status === 'rejected') throw result.reason as Error;
    return result.value;
  });

  onProgress?.({ phase: 'processing' });
  const buffers = await Promise.all(parts.map((part) => part.arrayBuffer()));
  const file = playlist.initSegmentUrl
    ? // fMP4 segments are already MP4 fragments: the init segment plus them only need
      // flattening, which is cheap enough for the main thread.
      new Blob([await flattenFragmentedMp4Lazy(concatBuffers(buffers))], { type: 'video/mp4' })
    : await remux(buffers, signal);

  await cache?.set(cacheKey, file);
  return { file, fileName, quality, fromCache: false };
}
