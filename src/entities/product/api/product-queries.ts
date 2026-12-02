import { type QueryClient, queryOptions } from '@tanstack/react-query';

import {
  type DataSource,
  fetchCardInfo,
  fetchDemoCatalog,
  fetchMediaRoutes,
  findPhotoHost,
  shouldRetryRequest,
} from '@/shared/api';
import { HttpError } from '@/shared/lib/download';

import { ProductNotFoundError } from '../model/errors';
import { toDemoProduct } from '../model/to-demo-product';
import { toProduct } from '../model/to-product';
import type { Product } from '../model/types';
import { getVideoInfo } from '../model/video';

const HOUR = 60 * 60 * 1000;

export const mediaRoutesQueryOptions = () =>
  queryOptions({
    queryKey: ['wb', 'media-routes'],
    queryFn: ({ signal }) => fetchMediaRoutes(signal),
    // Changes rarely (new storage hosts for new products); loadProduct refreshes it on a miss.
    staleTime: HOUR,
    retry: shouldRetryRequest,
    meta: { persist: true },
  });

/**
 * Whether WB's CDN answers from here: it only does from Russia (and not through a foreign VPN).
 * A live request each visit, never persisted; a success also refreshes the route map.
 */
export const wbAvailabilityQueryOptions = () =>
  queryOptions({
    queryKey: ['wb', 'availability'],
    queryFn: async ({ client, signal }) => {
      client.setQueryData(mediaRoutesQueryOptions().queryKey, await fetchMediaRoutes(signal));
      return true;
    },
    staleTime: 5 * 60 * 1000,
    retry: shouldRetryRequest,
  });

async function loadProduct(article: number, client: QueryClient, signal: AbortSignal) {
  let routes = await client.query(mediaRoutesQueryOptions());
  let host = findPhotoHost(routes.photos, article);
  if (!host) {
    // New products land beyond the ranges of a cached map: refresh it once before giving up.
    routes = await client.query({ ...mediaRoutesQueryOptions(), staleTime: 0 });
    host = findPhotoHost(routes.photos, article);
  }
  if (!host) {
    throw new ProductNotFoundError(article);
  }

  try {
    return toProduct(article, await fetchCardInfo(host, article, signal), routes, host);
  } catch (error) {
    if (error instanceof HttpError && error.status === 404) {
      throw new ProductNotFoundError(article);
    }
    throw error;
  }
}

export const demoCatalogQueryOptions = () =>
  queryOptions({
    queryKey: ['demo', 'catalog'],
    queryFn: ({ signal }) => fetchDemoCatalog(signal),
    // Static files of this deployment.
    staleTime: Infinity,
    retry: shouldRetryRequest,
  });

async function loadDemoProduct(article: number, client: QueryClient) {
  const catalog = await client.query(demoCatalogQueryOptions());
  const item = catalog.find((product) => product.article === article);
  if (!item) {
    throw new ProductNotFoundError(article);
  }
  return toDemoProduct(item);
}

export const productQueryOptions = (article: number, source: DataSource = 'wb') =>
  queryOptions({
    queryKey: ['product', source, article],
    queryFn: ({ client, signal }) =>
      source === 'demo' ? loadDemoProduct(article, client) : loadProduct(article, client, signal),
    // WB cards are shown instantly on the next visit, then revalidated in the background once
    // stale. Demo products are local files: nothing to gain from persisting them.
    meta: { persist: source === 'wb' },
    // Not found and timeouts aren't retried: see shouldRetryRequest.
    retry: shouldRetryRequest,
  });

/** Quality and length of the product video: one small playlist request. */
export const videoInfoQueryOptions = (product: Product) =>
  queryOptions({
    queryKey: ['product', product.source, product.article, 'video', product.version],
    queryFn: ({ signal }) => getVideoInfo(product, signal),
    enabled: product.video !== null,
    staleTime: HOUR,
    retry: shouldRetryRequest,
  });
