/** CDN route map: which storage host serves which range of products. */
export const UPSTREAMS_URL = 'https://cdn.wbbasket.ru/api/v3/upstreams';

/** Video qualities WB encodes, best first. Not every product has every quality. */
export const VIDEO_QUALITIES = ['1440p', '1080p', '720p'] as const;
export type VideoQuality = (typeof VIDEO_QUALITIES)[number];

/** Photo sizes on the CDN. `hq` exists only for the photos listed in `best_qualities_photos`. */
export type PhotoSize = 'c246x328' | 'c516x688' | 'big' | 'hq';
