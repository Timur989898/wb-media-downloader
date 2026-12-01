// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';

import { mockFetch, streamedResponse } from '@/shared/lib/test';

import { HttpError } from './errors';
import { fetchBlob } from './fetch-blob';

describe('fetchBlob', () => {
  it('returns the body as a typed blob', async () => {
    mockFetch(() => streamedResponse(['webp-', 'bytes']));

    const blob = await fetchBlob('https://cdn/1.webp');

    expect(blob.type).toBe('image/webp');
    await expect(blob.text()).resolves.toBe('webp-bytes');
  });

  it('reports progress for every chunk against Content-Length', async () => {
    mockFetch(() => streamedResponse(['aaaa', 'bb', 'cccc']));
    const onProgress = vi.fn();

    const blob = await fetchBlob('https://cdn/1.webp', { onProgress });

    expect(onProgress.mock.calls).toEqual([
      [0, 10],
      [4, 10],
      [6, 10],
      [10, 10],
    ]);
    expect(blob.size).toBe(10);
  });

  it('reports an unknown total without Content-Length', async () => {
    mockFetch(() => streamedResponse(['abc'], { withLength: false }));
    const onProgress = vi.fn();

    await fetchBlob('https://cdn/1.webp', { onProgress });

    expect(onProgress).toHaveBeenLastCalledWith(3, null);
  });

  it('throws HttpError with the status for unsuccessful responses', async () => {
    mockFetch(() => new Response(null, { status: 404 }));

    await expect(fetchBlob('https://cdn/404.webp')).rejects.toMatchObject({
      name: 'HttpError',
      status: 404,
      url: 'https://cdn/404.webp',
    });
    await expect(fetchBlob('https://cdn/404.webp')).rejects.toBeInstanceOf(HttpError);
  });

  it('passes the abort signal to fetch', async () => {
    const fetchMock = mockFetch(() => streamedResponse(['x']));
    const controller = new AbortController();

    await fetchBlob('https://cdn/1.webp', { signal: controller.signal });

    expect(fetchMock.mock.calls[0]?.[1]?.signal).toBe(controller.signal);
  });
});
