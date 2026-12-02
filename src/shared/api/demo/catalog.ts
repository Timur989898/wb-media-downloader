import * as v from 'valibot';

import { fetchWithTimeout, HttpError } from '@/shared/lib/download';

import { REQUEST_TIMEOUT_MS } from '../wb/http';

const DemoProductSchema = v.object({
  article: v.number(),
  title: v.string(),
  brand: v.string(),
  photoCount: v.pipe(v.number(), v.integer(), v.minValue(0)),
  /** Photos that also exist in `hq` size, like WB's `best_qualities_photos`. */
  hqPhotos: v.array(v.number()),
  hasVideo: v.boolean(),
  updatedAt: v.string(),
});

const DemoCatalogSchema = v.object({ products: v.array(DemoProductSchema) });

export type DemoCatalogProduct = v.InferOutput<typeof DemoProductSchema>;

// Demo media is served by the app itself (public/demo), laid out like WB's CDN, so it works
// from anywhere and goes through the same download, zip and video pipeline.
const demoUrl = (path: string) =>
  new URL(`${import.meta.env.BASE_URL}demo/${path}`, window.location.href).href;

// `v` busts browser and CDN caches when regenerated files keep their paths, as on WB.
export const demoPhotoUrl = (article: number, size: string, index: number, version: string) =>
  demoUrl(`${article}/images/${size}/${index}.webp?v=${version}`);

export const demoPlaylistUrl = (article: number, quality: string, version: string) =>
  demoUrl(`${article}/hls/${quality}/index.m3u8?v=${version}`);

export async function fetchDemoCatalog(signal?: AbortSignal) {
  const url = demoUrl('catalog.json');
  const response = await fetchWithTimeout(url, { timeoutMs: REQUEST_TIMEOUT_MS, signal });
  if (!response.ok) {
    throw new HttpError(response.status, url);
  }
  return v.parse(DemoCatalogSchema, await response.json()).products;
}
