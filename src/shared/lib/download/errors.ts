import { isAbortError } from '@/shared/lib/async';

export class HttpError extends Error {
  override readonly name = 'HttpError';
  readonly status: number;
  readonly url: string;

  constructor(status: number, url: string) {
    super(`HTTP ${status} for ${url}`);
    this.status = status;
    this.url = url;
  }
}

/**
 * A media or playlist request answered with an HTML page: an error page, or the SPA fallback of
 * a static host serving index.html for any unknown path with status 200. Either way the file is
 * missing, so callers get a 404 and their fallbacks (another size, quality) kick in.
 */
export function assertNotHtmlPage(response: Response, url: string) {
  if (response.headers.get('content-type')?.includes('text/html')) {
    throw new HttpError(404, url);
  }
}

/** A request that gave up waiting (see fetchWithTimeout and the stall timeout of fetchBlob). */
export const isTimeoutError = (error: unknown) =>
  typeof error === 'object' && error !== null && 'name' in error && error.name === 'TimeoutError';

/**
 * Transient failures worth retrying: network errors, stalled transfers, rate limiting, server
 * errors. Client errors such as 404 won't change on their own.
 */
export function isRetryableError(error: unknown) {
  if (isAbortError(error)) return false;
  if (isTimeoutError(error)) return true;
  if (error instanceof HttpError) {
    return error.status >= 500 || error.status === 408 || error.status === 429;
  }
  // fetch rejects with a TypeError on network failures (offline, reset connection, DNS).
  // A CORS rejection looks the same and is retried in vain, but it can't be told apart.
  return error instanceof TypeError;
}

export type NetworkErrorKind = 'not-found' | 'unreachable' | 'other';

/** The innermost `cause`: aggregate errors keep the original failure there. */
const rootCause = (error: unknown): unknown =>
  error instanceof Error && error.cause !== undefined ? rootCause(error.cause) : error;

/**
 * What a failed request means for the user: the file doesn't exist, the server can't be
 * reached (timeout or dropped connection), or something else.
 */
export function classifyNetworkError(error: unknown): NetworkErrorKind {
  const cause = rootCause(error);
  if (cause instanceof HttpError && cause.status === 404) return 'not-found';
  if (isTimeoutError(cause) || cause instanceof TypeError) return 'unreachable';
  return 'other';
}
