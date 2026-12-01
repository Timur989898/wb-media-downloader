import { describe, expect, it } from 'vitest';

import { isAbortError, sleep } from './abort';

describe('sleep', () => {
  it('resolves after the delay', async () => {
    await expect(sleep(1)).resolves.toBeUndefined();
  });

  it('rejects with an AbortError as soon as the signal is aborted', async () => {
    const controller = new AbortController();
    const pending = sleep(60_000, controller.signal);

    controller.abort();

    const error = await pending.catch((reason: unknown) => reason);
    expect(isAbortError(error)).toBe(true);
  });

  it('rejects immediately for an already aborted signal', async () => {
    const error = await sleep(60_000, AbortSignal.abort()).catch((reason: unknown) => reason);

    expect(isAbortError(error)).toBe(true);
  });
});

describe('isAbortError', () => {
  it('tells aborts apart from other errors', () => {
    expect(isAbortError(new DOMException('Aborted', 'AbortError'))).toBe(true);
    expect(isAbortError(Object.assign(new Error('Aborted'), { name: 'AbortError' }))).toBe(true);
    expect(isAbortError(new DOMException('Nope', 'NetworkError'))).toBe(false);
    expect(isAbortError(new Error('AbortError'))).toBe(false);
    expect(isAbortError('AbortError')).toBe(false);
  });
});
