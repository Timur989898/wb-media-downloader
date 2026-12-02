import {
  type DemoCatalogProduct,
  demoPhotoUrl,
  demoPlaylistUrl,
  VIDEO_QUALITIES,
} from '@/shared/api';

import type { Product, ProductPhoto } from './types';

/** Maps a demo catalog entry to the product model, mirroring the WB conventions it imitates. */
export function toDemoProduct(item: DemoCatalogProduct): Product {
  const hqIndexes = new Set(item.hqPhotos);
  const updatedAt = Date.parse(item.updatedAt);
  const version = Number.isNaN(updatedAt) ? '0' : String(updatedAt);

  const photos = Array.from({ length: item.photoCount }, (_, offset): ProductPhoto => {
    const index = offset + 1;
    const big = demoPhotoUrl(item.article, 'big', index, version);
    return {
      index,
      thumbnailUrl: demoPhotoUrl(item.article, 'c246x328', index, version),
      originalUrls: hqIndexes.has(index)
        ? [demoPhotoUrl(item.article, 'hq', index, version), big]
        : [big],
    };
  });

  return {
    source: 'demo',
    article: item.article,
    title: item.title,
    brand: item.brand,
    photos,
    video: item.hasVideo
      ? {
          sources: VIDEO_QUALITIES.map((quality) => ({
            quality,
            playlistUrl: demoPlaylistUrl(item.article, quality, version),
          })),
        }
      : null,
    version,
  };
}
