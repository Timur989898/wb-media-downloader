import {
  fetchWithTimeout,
  HttpError,
  isRetryableError,
  isTimeoutError,
} from '@/shared/lib/download';

/** WB answers small JSON in well under a second; silence this long means it's unreachable. */
export const REQUEST_TIMEOUT_MS = 8000;

/**
 * GETs JSON from the CDN. `cache: 'no-cache'` makes the browser revalidate its copy (the CDN sends
 * max-age=86400 and an ETag), so a refetch sees updates at the cost of a cheap 304, not a day late.
 */
export async function fetchJson(url: string, signal?: AbortSignal): Promise<unknown> {
  const response = await fetchWithTimeout(url, {
    timeoutMs: REQUEST_TIMEOUT_MS,
    signal,
    cache: 'no-cache',
  });
  if (!response.ok) {
    throw new HttpError(response.status, url);
  }
  return response.json();
}

/**
 * Retry rule for WB queries: only quick transient failures (dropped connection, 5xx, 429).
 * A timeout isn't retried: WB is most likely unreachable, and retrying would only delay telling
 * the user so by another 8 seconds per attempt.
 */
export const shouldRetryRequest = (failureCount: number, error: unknown) =>
  failureCount < 2 && isRetryableError(error) && !isTimeoutError(error);
