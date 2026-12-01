// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';

import { isAbortError } from '@/shared/lib/async';
import { mockFetch, streamedResponse } from '@/shared/lib/test';

import { type BlobStore, downloadFiles } from './download-files';

const fast = { retryDelayMs: 1 };
const urls = (count: number) =>
  Array.from({ length: count }, (_, index) => ({ urls: [`https://cdn/${index}.webp`] as const }));

const texts = (results: PromiseSettledResult<Blob>[]) =>
  Promise.all(
    results.map((result) =>
      result.status === 'fulfilled' ? result.value.text() : Promise.resolve(null),
    ),
  );

const createMemoryStore = (entries: Record<string, string> = {}) => {
  const map = new Map(Object.entries(entries).map(([key, text]) => [key, new Blob([text])]));
  const store: BlobStore = {
    get: (key) => Promise.resolve(map.get(key)),
    set: (key, blob) => Promise.resolve(map.set(key, blob)),
  };
  return { store, map };
};

describe('downloadFiles', () => {
  it('downloads in parallel within the limit and keeps the input order', async () => {
    let inFlight = 0;
    let maxInFlight = 0;
    mockFetch(async (url) => {
      inFlight += 1;
      maxInFlight = Math.max(maxInFlight, inFlight);
      // Later files finish first, so order must come from the input, not completion.
      await new Promise((resolve) =>
        setTimeout(resolve, 20 - Number(/(\d+)\.webp/.exec(url)?.[1])),
      );
      inFlight -= 1;
      return streamedResponse([url]);
    });

    const results = await downloadFiles(urls(5), { concurrency: 2, ...fast });

    expect(maxInFlight).toBe(2);
    await expect(texts(results)).resolves.toEqual(urls(5).map(({ urls: [url] }) => url));
  });

  it('retries transient failures but not permanent ones', async () => {
    const attempts = new Map<string, number>();
    const fetchMock = mockFetch((url) => {
      const attempt = (attempts.get(url) ?? 0) + 1;
      attempts.set(url, attempt);
      if (url.endsWith('0.webp')) return new Response(null, { status: attempt < 3 ? 503 : 200 });
      return new Response(null, { status: 404 });
    });

    const [flaky, missing] = await downloadFiles(urls(2), { retries: 2, ...fast });

    expect(flaky?.status).toBe('fulfilled');
    expect(missing).toMatchObject({ status: 'rejected', reason: { status: 404 } });
    expect(fetchMock).toHaveBeenCalledTimes(4); // 3 attempts + 1
  });

  it('serves cached files without the network and caches downloaded ones', async () => {
    const fetchMock = mockFetch((url) => streamedResponse([`fresh ${url}`]));
    const { store, map } = createMemoryStore({ 'photo-0': 'cached 0' });

    const results = await downloadFiles(
      [
        { urls: ['https://cdn/0.webp'], cacheKey: 'photo-0' },
        { urls: ['https://cdn/1.webp'], cacheKey: 'photo-1' },
        { urls: ['https://cdn/segment.ts'] },
      ],
      { cache: store, ...fast },
    );

    await expect(texts(results)).resolves.toEqual([
      'cached 0',
      'fresh https://cdn/1.webp',
      'fresh https://cdn/segment.ts',
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect([...map.keys()]).toEqual(['photo-0', 'photo-1']);
  });

  it('reports the final progress', async () => {
    mockFetch((url) =>
      url.endsWith('1.webp') ? new Response(null, { status: 404 }) : streamedResponse(['12345']),
    );
    const onProgress = vi.fn();

    await downloadFiles(urls(3), { onProgress, ...fast });

    expect(onProgress).toHaveBeenLastCalledWith({
      total: 3,
      completed: 2,
      failed: 1,
      loadedBytes: 10,
      fraction: 1,
    });
  });

  it('falls back to the next URL when one is missing, but not on other errors', async () => {
    const fetchMock = mockFetch((url) => {
      if (url.includes('/hq/')) return new Response(null, { status: 404 });
      if (url.includes('/broken/')) return new Response(null, { status: 403 });
      return streamedResponse([url]);
    });

    const [fallback, failed] = await downloadFiles(
      [
        { urls: ['https://cdn/hq/1.webp', 'https://cdn/big/1.webp'] },
        { urls: ['https://cdn/broken/2.webp', 'https://cdn/big/2.webp'] },
      ],
      fast,
    );

    expect(fallback?.status === 'fulfilled' && (await fallback.value.text())).toBe(
      'https://cdn/big/1.webp',
    );
    expect(failed).toMatchObject({ status: 'rejected', reason: { status: 403 } });
    expect(fetchMock.requestedUrls()).not.toContain('https://cdn/big/2.webp');
  });

  it('reports the last 404 when no URL is available', async () => {
    mockFetch(() => new Response(null, { status: 404 }));

    const [result] = await downloadFiles([{ urls: ['https://cdn/a', 'https://cdn/b'] }], fast);

    expect(result).toMatchObject({
      status: 'rejected',
      reason: { status: 404, url: 'https://cdn/b' },
    });
  });

  it('with stopOnError, cancels the rest and rejects with the first failure', async () => {
    const fetchMock = mockFetch(async (url, init) => {
      if (url.endsWith('1.webp')) return new Response(null, { status: 404 });
      await new Promise((resolve) => setTimeout(resolve, 20));
      init?.signal?.throwIfAborted();
      return streamedResponse([url]);
    });

    const error = await downloadFiles(urls(10), {
      concurrency: 2,
      stopOnError: true,
      ...fast,
    }).catch((reason: unknown) => reason);

    expect(error).toMatchObject({ name: 'HttpError', status: 404 });
    expect(fetchMock.mock.calls.length).toBeLessThan(10);
  });

  it('rejects with an AbortError when cancelled', async () => {
    const controller = new AbortController();
    mockFetch((_, init) => {
      controller.abort();
      init?.signal?.throwIfAborted();
      return streamedResponse(['never']);
    });

    const error = await downloadFiles(urls(3), { signal: controller.signal, ...fast }).catch(
      (reason: unknown) => reason,
    );

    expect(isAbortError(error)).toBe(true);
  });
});
