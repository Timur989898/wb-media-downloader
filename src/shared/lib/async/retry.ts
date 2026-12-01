import { sleep } from './abort';

type RetryOptions = {
  /** Extra attempts after the first one. */
  retries: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  signal?: AbortSignal | undefined;
  /** Return false for errors that won't go away on their own (e.g. HTTP 404). */
  shouldRetry?: (error: unknown) => boolean;
  /** Injectable for deterministic tests. */
  random?: () => number;
};

/**
 * Retries a failed operation with exponential backoff and full jitter. Jitter matters here:
 * parallel downloads that fail together (e.g. a CDN hiccup) must not retry in lockstep.
 */
export async function retry<T>(
  operation: (attempt: number) => Promise<T>,
  {
    retries,
    baseDelayMs = 500,
    maxDelayMs = 8000,
    signal,
    shouldRetry = () => true,
    random = Math.random,
  }: RetryOptions,
): Promise<T> {
  for (let attempt = 0; ; attempt += 1) {
    signal?.throwIfAborted();
    try {
      return await operation(attempt);
    } catch (error) {
      if (attempt >= retries || signal?.aborted || !shouldRetry(error)) {
        throw error;
      }
      await sleep(random() * Math.min(maxDelayMs, baseDelayMs * 2 ** attempt), signal);
    }
  }
}
