import { describe, expect, it } from 'vitest';

import { isAbortError, sleep } from './abort';
import { mapWithConcurrency } from './concurrency';

describe('mapWithConcurrency', () => {
  it('keeps input order and never exceeds the limit', async () => {
    let running = 0;
    let maxRunning = 0;
    const delays = [30, 5, 20, 1, 10, 15];

    const results = await mapWithConcurrency(delays, 2, async (delay, index) => {
      running += 1;
      maxRunning = Math.max(maxRunning, running);
      await sleep(delay);
      running -= 1;
      return index;
    });

    expect(maxRunning).toBe(2);
    expect(results).toEqual(delays.map((_, index) => ({ status: 'fulfilled', value: index })));
  });

  it('reports failures without stopping the other items', async () => {
    const results = await mapWithConcurrency([1, 2, 3], 3, (item) =>
      item === 2 ? Promise.reject(new Error('boom')) : Promise.resolve(item * 10),
    );

    expect(results).toEqual([
      { status: 'fulfilled', value: 10 },
      { status: 'rejected', reason: new Error('boom') },
      { status: 'fulfilled', value: 30 },
    ]);
  });

  it('stops starting new items once aborted', async () => {
    const controller = new AbortController();
    const started: number[] = [];

    const result = mapWithConcurrency(
      [0, 1, 2, 3, 4, 5],
      2,
      async (item) => {
        started.push(item);
        if (item === 1) controller.abort();
        await sleep(5);
        return item;
      },
      controller.signal,
    ).catch((error: unknown) => error);

    expect(isAbortError(await result)).toBe(true);
    expect(started).toEqual([0, 1]);
  });

  it('handles an empty list', async () => {
    await expect(mapWithConcurrency([], 4, () => Promise.resolve(1))).resolves.toEqual([]);
  });
});
