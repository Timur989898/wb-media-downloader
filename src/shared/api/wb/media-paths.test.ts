import { describe, expect, it } from 'vitest';

import upstreams from './__fixtures__/upstreams.json';
import {
  cardInfoUrl,
  findPhotoHost,
  findVideoHost,
  photoUrl,
  videoPlaylistUrl,
} from './media-paths';
import { parseMediaRoutes } from './upstreams';

const routes = parseMediaRoutes(upstreams);
const NM = 604174866;

// Expected URLs are the ones WB's own site requested for this product (captured in a HAR).
describe('WB media paths', () => {
  it('picks the storage hosts WB uses for the product', () => {
    expect(findPhotoHost(routes.photos, NM)).toBe('basket-30.wbbasket.ru');
    expect(findVideoHost(routes.videos, NM)).toBe('videonme-basket-10.wbbasket.ru');
  });

  it('builds the card info, photo and video playlist URLs', () => {
    expect(cardInfoUrl('basket-30.wbbasket.ru', NM)).toBe(
      'https://basket-30.wbbasket.ru/vol6041/part604174/604174866/info/ru/card.json',
    );
    expect(
      photoUrl({ host: 'basket-30.wbbasket.ru', nm: NM, size: 'hq', index: 2, version: '17' }),
    ).toBe('https://basket-30.wbbasket.ru/vol6041/part604174/604174866/images/hq/2.webp?v=17');
    expect(videoPlaylistUrl('videonme-basket-10.wbbasket.ru', NM, '1440p')).toBe(
      'https://videonme-basket-10.wbbasket.ru/vol114/part60417/604174866/hls/1440p/index.m3u8',
    );
  });

  it('returns null instead of building a broken URL when no host covers the product', () => {
    const beyondKnownRanges = 9_999_999_999;

    expect(findPhotoHost(routes.photos, beyondKnownRanges)).toBeNull();
    expect(findPhotoHost([], NM)).toBeNull();
  });
});
