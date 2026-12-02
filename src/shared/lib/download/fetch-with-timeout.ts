type FetchWithTimeoutOptions = {
  timeoutMs: number;
  signal?: AbortSignal | undefined;
  cache?: RequestCache;
};

/**
 * fetch that gives up after `timeoutMs`, rejecting with a TimeoutError. The timeout also covers
 * reading the body. Without it a connection that hangs (as WB does from blocked regions) would
 * keep the UI waiting indefinitely.
 */
export function fetchWithTimeout(
  url: string,
  { timeoutMs, signal, cache }: FetchWithTimeoutOptions,
) {
  const timeout = AbortSignal.timeout(timeoutMs);
  return fetch(url, {
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    ...(cache && { cache }),
  });
}
