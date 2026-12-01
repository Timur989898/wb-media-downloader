/**
 * Maps items through an async worker with at most `limit` running at once, keeping the input
 * order. Never rejects because of a worker failure: every outcome is reported, so callers can
 * decide whether a partial result is useful (a zip of 18/19 photos is; a video with a missing
 * segment is not, and its caller can abort the signal on the first failure).
 *
 * Rejects only when `signal` is aborted; no new items start after that.
 */
export async function mapWithConcurrency<T, R>(
  items: readonly T[],
  limit: number,
  worker: (item: T, index: number) => Promise<R>,
  signal?: AbortSignal,
): Promise<PromiseSettledResult<R>[]> {
  const results: PromiseSettledResult<R>[] = [];
  // One iterator shared by all runners: each `next()` hands out the next unclaimed item.
  const queue = items.entries();

  const runner = async () => {
    for (const [index, item] of queue) {
      signal?.throwIfAborted();
      try {
        results[index] = { status: 'fulfilled', value: await worker(item, index) };
      } catch (reason) {
        results[index] = { status: 'rejected', reason };
      }
    }
  };

  const runners = Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, runner);
  await Promise.all(runners);
  signal?.throwIfAborted();
  return results;
}
