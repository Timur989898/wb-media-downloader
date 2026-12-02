import { describe, expect, it } from 'vitest';

import { classifyNetworkError, HttpError, isRetryableError } from './errors';

const timeout = new DOMException('timed out', 'TimeoutError');

describe('classifyNetworkError', () => {
  it('tells missing files, unreachable servers and other failures apart', () => {
    expect(classifyNetworkError(new HttpError(404, 'u'))).toBe('not-found');
    expect(classifyNetworkError(timeout)).toBe('unreachable');
    expect(classifyNetworkError(new TypeError('Failed to fetch'))).toBe('unreachable');
    expect(classifyNetworkError(new HttpError(500, 'u'))).toBe('other');
  });

  it('looks at the original failure inside wrapping errors', () => {
    expect(classifyNetworkError(new Error('None downloaded', { cause: timeout }))).toBe(
      'unreachable',
    );
  });
});

describe('isRetryableError', () => {
  it('retries transient failures only', () => {
    expect(isRetryableError(timeout)).toBe(true);
    expect(isRetryableError(new HttpError(503, 'u'))).toBe(true);
    expect(isRetryableError(new HttpError(404, 'u'))).toBe(false);
    expect(isRetryableError(new DOMException('Aborted', 'AbortError'))).toBe(false);
  });
});
