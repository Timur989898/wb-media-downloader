import {
  type DataSource,
  demoPhotoUrl,
  findPhotoHost,
  type MediaRoutes,
  photoUrl,
} from '@/shared/api';

type ThumbnailParams = {
  source: DataSource;
  article: number;
  /** The product's media version; null when unknown. */
  version: string | null;
};

/**
 * Thumbnail of a product's first photo, built from the article without loading the card. It is
 * the same URL the product dialog uses, so for a viewed product it comes from the browser cache.
 * Null for a WB product while the route map is unknown or doesn't cover the article.
 */
export function firstPhotoThumbnailUrl(
  { source, article, version }: ThumbnailParams,
  routes: MediaRoutes | undefined,
) {
  // Any value works when the version is unknown: it only misses the browser cache once.
  const knownVersion = version ?? '0';
  if (source === 'demo') return demoPhotoUrl(article, 'c246x328', 1, knownVersion);

  const host = routes ? findPhotoHost(routes.photos, article) : null;
  return host
    ? photoUrl({ host, nm: article, size: 'c246x328', index: 1, version: knownVersion })
    : null;
}
