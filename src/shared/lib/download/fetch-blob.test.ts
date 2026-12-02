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

  it('gives up on a transfer that stalls, with a TimeoutError', async () => {
    // Sends one chunk, then nothing; aborting errors the body like a real fetch would.
    vi.stubGlobal(
      'fetch',
      vi.fn((_: string, init?: RequestInit) => {
        const body = new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(new TextEncoder().encode('first chunk'));
            init?.signal?.addEventListener('abort', () => {
              controller.error(init.signal?.reason);
            });
          },
        });
        return Promise.resolve(new Response(body));
      }),
    );
    const onProgress = vi.fn();

    const error = await fetchBlob('https://cdn/1.ts', { stallTimeoutMs: 30, onProgress }).catch(
      (e: unknown) => e,
    );

    expect(error).toMatchObject({ name: 'TimeoutError' });
    expect(onProgress).toHaveBeenCalledWith(11, null);
  });

  it('treats an HTML page instead of the file as missing (SPA fallback of static hosts)', async () => {
    mockFetch(() => new Response('<!doctype html>', { headers: { 'content-type': 'text/html' } }));

    await expect(fetchBlob('https://stand/demo/1/images/hq/2.webp')).rejects.toMatchObject({
      name: 'HttpError',
      status: 404,
    });
  });

  it('passes the abort signal to fetch', async () => {
    const fetchMock = mockFetch(() => streamedResponse(['x']));
    const controller = new AbortController();

    await fetchBlob('https://cdn/1.webp', { signal: controller.signal });

    controller.abort();
    expect(fetchMock.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
  });
});
