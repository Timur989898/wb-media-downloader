import { mapWithConcurrency, retry } from '@/shared/lib/async';

import { HttpError, isRetryableError } from './errors';
import { fetchBlob } from './fetch-blob';
import { createProgressTracker, type DownloadProgress } from './progress';

export type DownloadTask = {
  /** Tried in order: the next one is a fallback when the previous answers 404. */
  urls: readonly [string, ...string[]];
  /** Key in the blob cache; omit to always go to the network (e.g. video segments). */
  cacheKey?: string;
};

export type BlobStore = {
  get: (key: string) => Promise<Blob | undefined>;
  set: (key: string, blob: Blob) => Promise<unknown>;
};

type DownloadFilesOptions = {
  /** Parallel requests; browsers allow 6 per host over HTTP/1.1. */
  concurrency?: number;
  retries?: number;
  retryDelayMs?: number;
  signal?: AbortSignal | undefined;
  /** Consulted before the network and filled after a download. */
  cache?: BlobStore | undefined;
  onProgress?: ((progress: DownloadProgress) => void) | undefined;
  progressIntervalMs?: number;
  /**
   * Cancel the remaining downloads after the first failure (once retries are exhausted) and
   * reject with it: for results that are useless when incomplete, like video segments.
   */
  stopOnError?: boolean;
};

/**
 * Downloads files in parallel with retries, optional caching and aggregated progress.
 * Resolves with one outcome per task in input order, so callers decide what a partial
 * failure means. Rejects when `signal` is aborted, or with the first failure if `stopOnError`.
 */
export async function downloadFiles(
  tasks: readonly DownloadTask[],
  {
    concurrency = 6,
    retries = 2,
    retryDelayMs = 500,
    signal,
    cache,
    onProgress,
    progressIntervalMs = 100,
    stopOnError = false,
  }: DownloadFilesOptions = {},
): Promise<PromiseSettledResult<Blob>[]> {
  const progress = createProgressTracker(tasks.length, onProgress, progressIntervalMs);
  const cacheWrites: Promise<unknown>[] = [];
  // Aborted with the first failure when `stopOnError` is set; also follows the caller's signal.
  const failFast = new AbortController();
  const abortSignal = signal ? AbortSignal.any([signal, failFast.signal]) : failFast.signal;

  const fetchWithRetries = (url: string, index: number) =>
    retry(
      () =>
        fetchBlob(url, {
          signal: abortSignal,
          onProgress: (loaded, size) => progress.loading(index, loaded, size),
        }),
      { retries, baseDelayMs: retryDelayMs, signal: abortSignal, shouldRetry: isRetryableError },
    );

  const fetchFirstAvailable = async (urls: DownloadTask['urls'], index: number) => {
    let notFound: unknown;
    for (const url of urls) {
      try {
        return await fetchWithRetries(url, index);
      } catch (error) {
        if (!(error instanceof HttpError && error.status === 404)) throw error;
        notFound = error;
      }
    }
    throw notFound;
  };

  const download = async ({ urls, cacheKey }: DownloadTask, index: number) => {
    try {
      const cached = cacheKey === undefined ? undefined : await cache?.get(cacheKey);
      if (cached) {
        progress.completed(index, cached.size);
        return cached;
      }

      const blob = await fetchFirstAvailable(urls, index);
      progress.completed(index, blob.size);
      // Written in the background so caching never slows the downloads down.
      if (cacheKey !== undefined && cache) cacheWrites.push(cache.set(cacheKey, blob));
      return blob;
    } catch (error) {
      progress.failed(index);
      if (stopOnError) failFast.abort(error);
      throw error;
    }
  };

  try {
    const results = await mapWithConcurrency(tasks, concurrency, download, abortSignal);
    // Callers may read the cache right after (e.g. its size), so let the writes land first.
    await Promise.all(cacheWrites);
    progress.flush();
    return results;
  } finally {
    progress.dispose();
  }
}
