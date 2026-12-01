import type { RemuxRequest, RemuxResponse } from './remux.worker';

/**
 * Remuxes MPEG-TS segments into an MP4 off the main thread: it's CPU-bound and would freeze the
 * UI for a large video. The segment buffers are transferred to the worker, not copied.
 */
export function remuxTsToMp4InWorker(segments: ArrayBuffer[], signal?: AbortSignal) {
  return new Promise<Blob>((resolve, reject) => {
    signal?.throwIfAborted();

    const worker = new Worker(new URL('./remux.worker.ts', import.meta.url), { type: 'module' });
    const cleanup = () => {
      worker.terminate();
      signal?.removeEventListener('abort', onAbort);
    };
    const onAbort = () => {
      cleanup();
      reject(signal?.reason as Error);
    };
    signal?.addEventListener('abort', onAbort, { once: true });

    worker.onmessage = ({ data }: MessageEvent<RemuxResponse>) => {
      cleanup();
      if (data.ok) {
        resolve(new Blob([data.mp4], { type: 'video/mp4' }));
      } else {
        reject(new Error(data.error));
      }
    };
    worker.onerror = (event) => {
      cleanup();
      reject(new Error(event.message || 'Video processing failed'));
    };

    worker.postMessage({ segments } satisfies RemuxRequest, segments);
  });
}
