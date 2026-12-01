import { describe, expect, it, vi } from 'vitest';

import { isAbortError } from './abort';
import { retry } from './retry';

const fast = { baseDelayMs: 1, random: () => 1 };

describe('retry', () => {
  it('returns the first successful result', async () => {
    const operation = vi
      .fn<(attempt: number) => Promise<string>>()
      .mockRejectedValueOnce(new Error('flaky'))
      .mockResolvedValueOnce('ok');

    await expect(retry(operation, { retries: 2, ...fast })).resolves.toBe('ok');
    expect(operation).toHaveBeenCalledTimes(2);
  });

  it('gives up after the allowed retries with the last error', async () => {
    const operation = vi.fn(() => Promise.reject(new Error('down')));

    await expect(retry(operation, { retries: 2, ...fast })).rejects.toThrow('down');
    expect(operation).toHaveBeenCalledTimes(3);
  });

  it('does not retry errors marked as permanent', async () => {
    const operation = vi.fn(() => Promise.reject(new Error('not found')));

    await expect(
      retry(operation, { retries: 5, ...fast, shouldRetry: () => false }),
    ).rejects.toThrow('not found');
    expect(operation).toHaveBeenCalledOnce();
  });

  it('grows the delay exponentially, capped by maxDelayMs', async () => {
    vi.useFakeTimers();
    const operation = vi.fn(() => Promise.reject(new Error('down')));
    const result = retry(operation, {
      retries: 3,
      baseDelayMs: 100,
      maxDelayMs: 250,
      random: () => 1,
    }).catch((error: unknown) => error);

    await vi.advanceTimersByTimeAsync(99);
    expect(operation).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1); // 100 ms
    expect(operation).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(200); // 200 ms
    expect(operation).toHaveBeenCalledTimes(3);
    await vi.advanceTimersByTimeAsync(250); // 400 ms, capped at 250
    expect(operation).toHaveBeenCalledTimes(4);

    await expect(result).resolves.toBeInstanceOf(Error);
    vi.useRealTimers();
  });

  it('stops waiting for the next attempt when aborted', async () => {
    const controller = new AbortController();
    const operation = vi.fn(() => Promise.reject(new Error('down')));
    const result = retry(operation, {
      retries: 3,
      baseDelayMs: 60_000,
      random: () => 1,
      signal: controller.signal,
    }).catch((error: unknown) => error);

    await vi.waitFor(() => expect(operation).toHaveBeenCalledOnce());
    controller.abort();

    expect(isAbortError(await result)).toBe(true);
    expect(operation).toHaveBeenCalledOnce();
  });
});
