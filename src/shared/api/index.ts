// Demo products bundled with the app (public/demo).
export {
  type DemoCatalogProduct,
  demoPhotoUrl,
  demoPlaylistUrl,
  fetchDemoCatalog,
} from './demo/catalog';
export type { DataSource } from './source';
// Wildberries CDN: route map, static product cards and media URLs.
export { type CardInfo, fetchCardInfo, parseCardInfo } from './wb/card-info';
export { type PhotoSize, VIDEO_QUALITIES, type VideoQuality } from './wb/config';
export { REQUEST_TIMEOUT_MS, shouldRetryRequest } from './wb/http';
export {
  cardInfoUrl,
  findPhotoHost,
  findVideoHost,
  type HostRange,
  photoUrl,
  videoPlaylistUrl,
} from './wb/media-paths';
export { fetchMediaRoutes, type MediaRoutes, parseMediaRoutes } from './wb/upstreams';
