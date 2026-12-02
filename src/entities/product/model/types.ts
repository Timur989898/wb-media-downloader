import type { DataSource } from '@/shared/api';

export type ProductPhoto = {
  /** 1-based position in the card, as on the marketplace. */
  index: number;
  thumbnailUrl: string;
  /** Full-size sources, best first; the next one is a fallback if the CDN lacks the previous. */
  originalUrls: readonly [string, ...string[]];
};

export type ProductVideoSource = {
  quality: string;
  /** HLS playlist. */
  playlistUrl: string;
};

export type ProductVideo = {
  /** Best quality first; lower ones are tried when a better one is missing. */
  sources: readonly ProductVideoSource[];
};

/** Marketplace-agnostic product media. The WB specifics stay in the adapter that builds it. */
export type Product = {
  source: DataSource;
  article: number;
  title: string | null;
  brand: string | null;
  photos: ProductPhoto[];
  video: ProductVideo | null;
  /** Changes whenever the seller updates the card; versions media URLs and cache keys. */
  version: string;
};
