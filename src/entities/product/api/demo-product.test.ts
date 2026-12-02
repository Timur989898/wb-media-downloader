import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';

import { mockFetch } from '@/shared/lib/test';

import { ProductNotFoundError } from '../model/errors';
import { productQueryOptions } from './product-queries';

const catalog = {
  products: [
    {
      article: 900000000001,
      title: 'Кроссовки беговые',
      brand: 'Polar Step',
      photoCount: 3,
      hqPhotos: [1, 3],
      hasVideo: true,
      updatedAt: '2026-12-02T00:00:00Z',
    },
  ],
};

const createClient = () => new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });

describe('demo products', () => {
  it('are built from the bundled catalog with media served by the app', async () => {
    const fetchMock = mockFetch(() => Response.json(catalog));

    const product = await createClient().query(productQueryOptions(900000000001, 'demo'));

    expect(fetchMock.requestedUrls()).toEqual([`${window.location.origin}/demo/catalog.json`]);
    expect(product).toMatchObject({
      source: 'demo',
      title: 'Кроссовки беговые',
      brand: 'Polar Step',
    });
    const v = `?v=${Date.parse('2026-12-02T00:00:00Z')}`;
    expect(product.photos[0]).toEqual({
      index: 1,
      thumbnailUrl: `${window.location.origin}/demo/900000000001/images/c246x328/1.webp${v}`,
      originalUrls: [
        `${window.location.origin}/demo/900000000001/images/hq/1.webp${v}`,
        `${window.location.origin}/demo/900000000001/images/big/1.webp${v}`,
      ],
    });
    expect(product.photos[1]?.originalUrls).toHaveLength(1);
    expect(product.video?.sources[0]?.playlistUrl).toBe(
      `${window.location.origin}/demo/900000000001/hls/1440p/index.m3u8${v}`,
    );
  });

  it('report articles outside the demo catalog as not found', async () => {
    mockFetch(() => Response.json(catalog));

    const error = await createClient()
      .query(productQueryOptions(604174866, 'demo'))
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ProductNotFoundError);
  });

  it('are cached apart from WB products and never persisted', () => {
    const wb = productQueryOptions(1);
    const demo = productQueryOptions(1, 'demo');

    expect(wb.queryKey).not.toEqual(demo.queryKey);
    expect(wb.meta?.persist).toBe(true);
    expect(demo.meta?.persist).toBe(false);
  });
});
