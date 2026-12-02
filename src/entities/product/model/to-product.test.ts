import { describe, expect, it } from 'vitest';

import type { CardInfo, MediaRoutes } from '@/shared/api';

import { toProduct } from './to-product';

const NM = 604174866;
const PHOTO_HOST = 'basket-30.wbbasket.ru';
const routes: MediaRoutes = {
  photos: [{ from: 6000, to: 6100, host: PHOTO_HOST }],
  videos: [{ from: 108, to: 119, host: 'videonme-basket-10.wbbasket.ru' }],
};
const UPDATED_AT = '2026-12-01T13:43:37.985Z';
const VERSION = String(Date.parse(UPDATED_AT));

const card = (overrides: Partial<CardInfo> = {}): CardInfo => ({
  nm_id: NM,
  imt_name: 'Джинсы бананы широкие',
  selling: { brand_name: 'OBO' },
  media: { has_video: true, photo_count: 3, best_qualities_photos: [1, 3] },
  update_date: UPDATED_AT,
  ...overrides,
});

const base = `https://${PHOTO_HOST}/vol6041/part604174/${NM}/images`;

describe('toProduct', () => {
  it('maps the card details and versions media by the card update time', () => {
    const product = toProduct(NM, card(), routes, PHOTO_HOST);

    expect(product).toMatchObject({
      article: NM,
      title: 'Джинсы бананы широкие',
      brand: 'OBO',
      version: VERSION,
    });
  });

  it('prefers hq originals where WB has them, falling back to big', () => {
    const { photos } = toProduct(NM, card(), routes, PHOTO_HOST);

    expect(photos).toEqual([
      {
        index: 1,
        thumbnailUrl: `${base}/c246x328/1.webp?v=${VERSION}`,
        originalUrls: [`${base}/hq/1.webp?v=${VERSION}`, `${base}/big/1.webp?v=${VERSION}`],
      },
      {
        index: 2,
        thumbnailUrl: `${base}/c246x328/2.webp?v=${VERSION}`,
        originalUrls: [`${base}/big/2.webp?v=${VERSION}`],
      },
      {
        index: 3,
        thumbnailUrl: `${base}/c246x328/3.webp?v=${VERSION}`,
        originalUrls: [`${base}/hq/3.webp?v=${VERSION}`, `${base}/big/3.webp?v=${VERSION}`],
      },
    ]);
  });

  it('lists video playlists from the best quality down', () => {
    const { video } = toProduct(NM, card(), routes, PHOTO_HOST);

    expect(video?.sources.map((source) => source.quality)).toEqual(['1440p', '1080p', '720p']);
    expect(video?.sources[0]?.playlistUrl).toBe(
      `https://videonme-basket-10.wbbasket.ru/vol114/part60417/${NM}/hls/1440p/index.m3u8`,
    );
  });

  it('has no video when the card says so or when no video host covers the product', () => {
    expect(
      toProduct(NM, card({ media: { has_video: false } }), routes, PHOTO_HOST).video,
    ).toBeNull();
    expect(toProduct(NM, card(), { ...routes, videos: [] }, PHOTO_HOST).video).toBeNull();
  });

  it('tolerates sparse or broken cards', () => {
    const product = toProduct(
      NM,
      { nm_id: NM, imt_name: '  ', selling: { brand_name: '' }, update_date: 'yesterday' },
      routes,
      PHOTO_HOST,
    );

    expect(product).toEqual({
      source: 'wb',
      article: NM,
      title: null,
      brand: null,
      photos: [],
      video: null,
      version: '0',
    });
  });

  it('shows stylized brand letters as plain ones, but keeps the title as is', () => {
    const product = toProduct(
      NM,
      card({ imt_name: 'Плитка 1 м²', selling: { brand_name: '🄾🄱🄾' } }),
      routes,
      PHOTO_HOST,
    );

    expect(product.brand).toBe('OBO');
    expect(product.title).toBe('Плитка 1 м²');
  });

  it('caps an implausible photo count', () => {
    const { photos } = toProduct(
      NM,
      card({ media: { photo_count: 1_000_000 } }),
      routes,
      PHOTO_HOST,
    );

    expect(photos).toHaveLength(100);
  });
});
