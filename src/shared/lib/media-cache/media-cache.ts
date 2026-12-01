import { createBlobCache } from './blob-cache';

const MEGABYTE = 1024 * 1024;

/** Upper bound for downloaded media kept between visits. */
export const MEDIA_CACHE_MAX_BYTES = 300 * MEGABYTE;

/** Downloaded photos and assembled videos, reused instead of hitting the CDN again. */
export const mediaCache = createBlobCache({
  databaseName: 'wb-media-cache',
  maxBytes: MEDIA_CACHE_MAX_BYTES,
});
