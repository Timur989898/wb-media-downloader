import {
  type CardInfo,
  findVideoHost,
  type MediaRoutes,
  type PhotoSize,
  photoUrl,
  VIDEO_QUALITIES,
  videoPlaylistUrl,
} from '@/shared/api';

import type { Product, ProductPhoto } from './types';

/** Guards against a corrupted photo count turning into thousands of requests. */
const MAX_PHOTOS = 100;

/** Sellers sometimes leave fields blank: treat empty strings as missing. */
const textOrNull = (value: string | undefined) => {
  const text = value?.trim();
  return text === undefined || text === '' ? null : text;
};

/** Maps a WB card from the CDN to the marketplace-agnostic product model. */
export function toProduct(
  article: number,
  card: CardInfo,
  routes: MediaRoutes,
  photoHost: string,
): Product {
  const updatedAt = Date.parse(card.update_date ?? '');
  const version = Number.isNaN(updatedAt) ? '0' : String(updatedAt);

  const hqIndexes = new Set(card.media?.best_qualities_photos ?? []);
  const photoCount = Math.min(Math.max(card.media?.photo_count ?? 0, 0), MAX_PHOTOS);

  const photos = Array.from({ length: photoCount }, (_, offset): ProductPhoto => {
    const index = offset + 1;
    const url = (size: PhotoSize) =>
      photoUrl({ host: photoHost, nm: article, size, index, version });
    return {
      index,
      thumbnailUrl: url('c246x328'),
      originalUrls: hqIndexes.has(index) ? [url('hq'), url('big')] : [url('big')],
    };
  });

  const videoHost = card.media?.has_video ? findVideoHost(routes.videos, article) : null;

  return {
    source: 'wb',
    article,
    title: textOrNull(card.imt_name),
    // Sellers style brands with lookalike Unicode (e.g. "🄾🄱🄾"), which many fonts lack; NFKC
    // maps them to plain letters. Not applied to titles, where it would also turn "м²" into "м2".
    brand: textOrNull(card.selling?.brand_name?.normalize('NFKC')),
    photos,
    video: videoHost
      ? {
          sources: VIDEO_QUALITIES.map((quality) => ({
            quality,
            playlistUrl: videoPlaylistUrl(videoHost, article, quality),
          })),
        }
      : null,
    version,
  };
}
