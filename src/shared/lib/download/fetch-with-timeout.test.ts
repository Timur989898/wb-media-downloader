// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';

import { isAbortError } from '@/shared/lib/async';

import { isTimeoutError } from './errors';
import { fetchWithTimeout } from './fetch-with-timeout';

/** A server that accepts the connection and never answers, like WB from a blocked region. */
const hangingFetch = () =>
  vi.stubGlobal(
    'fetch',
    vi.fn(
      (_: string, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(init.signal?.reason as Error);
          });
        }),
    ),
  );

describe('fetchWithTimeout', () => {
  it('gives up with a TimeoutError when the server does not answer', async () => {
    hangingFetch();

    const error = await fetchWithTimeout('https://cdn/x', { timeoutMs: 20 }).catch(
      (e: unknown) => e,
    );

    expect(isTimeoutError(error)).toBe(true);
  });

  it('still honours the caller cancelling first', async () => {
    hangingFetch();
    const controller = new AbortController();

    const pending = fetchWithTimeout('https://cdn/x', {
      timeoutMs: 60_000,
      signal: controller.signal,
    });
    controller.abort();

    expect(isAbortError(await pending.catch((e: unknown) => e))).toBe(true);
  });
});
