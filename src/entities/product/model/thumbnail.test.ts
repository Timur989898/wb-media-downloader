import { describe, expect, it } from 'vitest';

import type { CardInfo, MediaRoutes } from '@/shared/api';

import { firstPhotoThumbnailUrl } from './thumbnail';
import { toDemoProduct } from './to-demo-product';
import { toProduct } from './to-product';

const NM = 604174866;
const PHOTO_HOST = 'basket-30.wbbasket.ru';
const routes: MediaRoutes = {
  photos: [{ from: 6000, to: 6100, host: PHOTO_HOST }],
  videos: [{ from: 108, to: 119, host: 'videonme-basket-10.wbbasket.ru' }],
};

const card: CardInfo = {
  nm_id: NM,
  imt_name: 'Джинсы',
  media: { has_video: false, photo_count: 3 },
  update_date: '2026-12-01T13:43:37.985Z',
};

describe('firstPhotoThumbnailUrl', () => {
  it('matches the thumbnail of the loaded WB product, so the browser cache serves it', () => {
    const product = toProduct(NM, card, routes, PHOTO_HOST);

    expect(
      firstPhotoThumbnailUrl({ source: 'wb', article: NM, version: product.version }, routes),
    ).toBe(product.photos[0]?.thumbnailUrl);
  });

  it('matches the thumbnail of a demo product', () => {
    const product = toDemoProduct({
      article: 900000000001,
      title: 'Кроссовки',
      brand: 'Polar Step',
      photoCount: 2,
      hqPhotos: [],
      hasVideo: false,
      updatedAt: '2026-12-02T12:00:00Z',
    });

    expect(
      firstPhotoThumbnailUrl(
        { source: 'demo', article: product.article, version: product.version },
        undefined,
      ),
    ).toBe(product.photos[0]?.thumbnailUrl);
  });

  it('still builds a URL when the version is unknown', () => {
    expect(firstPhotoThumbnailUrl({ source: 'wb', article: NM, version: null }, routes)).toMatch(
      /\/images\/c246x328\/1\.webp\?v=0$/,
    );
  });

  it('gives nothing for WB until the route map covers the article', () => {
    expect(
      firstPhotoThumbnailUrl({ source: 'wb', article: NM, version: '1' }, undefined),
    ).toBeNull();
    expect(firstPhotoThumbnailUrl({ source: 'wb', article: 1, version: '1' }, routes)).toBeNull();
  });
});
