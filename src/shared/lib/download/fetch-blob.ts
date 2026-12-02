import { assertNotHtmlPage, HttpError } from './errors';

type FetchBlobOptions = {
  signal?: AbortSignal | undefined;
  /** Called as bytes arrive. `totalBytes` is null when the server sends no Content-Length. */
  onProgress?: ((loadedBytes: number, totalBytes: number | null) => void) | undefined;
  /**
   * Give up (with a TimeoutError) when no data arrives for this long. Not a total timeout: a large
   * file on a slow connection may take long, but a stalled one must not hang forever.
   */
  stallTimeoutMs?: number;
};

/** Fetches a file as a Blob, reporting progress while the body streams in. */
export async function fetchBlob(
  url: string,
  { signal, onProgress, stallTimeoutMs = 15_000 }: FetchBlobOptions = {},
) {
  const stall = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const restartStallTimer = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      stall.abort(new DOMException(`No data for ${stallTimeoutMs} ms`, 'TimeoutError'));
    }, stallTimeoutMs);
  };

  try {
    restartStallTimer();
    const response = await fetch(url, {
      signal: signal ? AbortSignal.any([signal, stall.signal]) : stall.signal,
    });
    if (!response.ok) {
      throw new HttpError(response.status, url);
    }
    assertNotHtmlPage(response, url);
    if (!response.body) {
      return await response.blob();
    }

    // Note: with Content-Encoding the header counts compressed bytes; consumers clamp the ratio.
    const totalBytes = Number(response.headers.get('content-length')) || null;
    const reader = response.body.getReader();
    const chunks: Uint8Array<ArrayBuffer>[] = [];
    let loadedBytes = 0;

    onProgress?.(0, totalBytes);
    for (;;) {
      restartStallTimer();
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      loadedBytes += value.byteLength;
      onProgress?.(loadedBytes, totalBytes);
    }

    return new Blob(chunks, { type: response.headers.get('content-type') ?? '' });
  } finally {
    clearTimeout(timer);
  }
}
