import { HttpError } from './errors';

type FetchBlobOptions = {
  signal?: AbortSignal | undefined;
  /** Called as bytes arrive. `totalBytes` is null when the server sends no Content-Length. */
  onProgress?: ((loadedBytes: number, totalBytes: number | null) => void) | undefined;
};

/** Fetches a file as a Blob, reporting progress while the body streams in. */
export async function fetchBlob(url: string, { signal, onProgress }: FetchBlobOptions = {}) {
  const response = await fetch(url, { signal: signal ?? null });
  if (!response.ok) {
    throw new HttpError(response.status, url);
  }
  if (!onProgress || !response.body) {
    return response.blob();
  }

  // Note: with Content-Encoding the header counts compressed bytes; consumers clamp the ratio.
  const totalBytes = Number(response.headers.get('content-length')) || null;
  const reader = response.body.getReader();
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let loadedBytes = 0;

  onProgress(0, totalBytes);
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loadedBytes += value.byteLength;
    onProgress(loadedBytes, totalBytes);
  }

  return new Blob(chunks, { type: response.headers.get('content-type') ?? '' });
}
