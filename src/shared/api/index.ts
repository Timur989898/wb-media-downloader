// Wildberries CDN: route map, static product cards and media URLs.
export { type CardInfo, fetchCardInfo, parseCardInfo } from './wb/card-info';
export { type PhotoSize, VIDEO_QUALITIES, type VideoQuality } from './wb/config';
export {
  cardInfoUrl,
  findPhotoHost,
  findVideoHost,
  type HostRange,
  photoUrl,
  videoPlaylistUrl,
} from './wb/media-paths';
export { fetchMediaRoutes, type MediaRoutes, parseMediaRoutes } from './wb/upstreams';
