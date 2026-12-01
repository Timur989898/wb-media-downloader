import { mapWithConcurrency, retry } from '@/shared/lib/async';

import { isRetryableError } from './errors';
import { fetchBlob } from './fetch-blob';
import { createProgressTracker, type DownloadProgress } from './progress';

export type DownloadTask = {
  url: string;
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
};

/**
 * Downloads files in parallel with retries, optional caching and aggregated progress.
 * Resolves with one outcome per task in input order, so callers decide what a partial
 * failure means. Rejects only when `signal` is aborted.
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
  }: DownloadFilesOptions = {},
): Promise<PromiseSettledResult<Blob>[]> {
  const progress = createProgressTracker(tasks.length, onProgress, progressIntervalMs);
  const cacheWrites: Promise<unknown>[] = [];

  const download = async ({ url, cacheKey }: DownloadTask, index: number) => {
    try {
      const cached = cacheKey === undefined ? undefined : await cache?.get(cacheKey);
      if (cached) {
        progress.completed(index, cached.size);
        return cached;
      }

      const blob = await retry(
        () =>
          fetchBlob(url, {
            signal,
            onProgress: (loaded, size) => progress.loading(index, loaded, size),
          }),
        { retries, baseDelayMs: retryDelayMs, signal, shouldRetry: isRetryableError },
      );
      progress.completed(index, blob.size);
      // Written in the background so caching never slows the downloads down.
      if (cacheKey !== undefined && cache) cacheWrites.push(cache.set(cacheKey, blob));
      return blob;
    } catch (error) {
      progress.failed(index);
      throw error;
    }
  };

  try {
    const results = await mapWithConcurrency(tasks, concurrency, download, signal);
    // Callers may read the cache right after (e.g. its size), so let the writes land first.
    await Promise.all(cacheWrites);
    progress.flush();
    return results;
  } finally {
    progress.dispose();
  }
}
