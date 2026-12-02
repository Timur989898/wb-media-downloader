import { type QueryClient, queryOptions } from '@tanstack/react-query';

import { fetchCardInfo, fetchMediaRoutes, findPhotoHost, shouldRetryRequest } from '@/shared/api';
import { HttpError } from '@/shared/lib/download';

import { ProductNotFoundError } from '../model/errors';
import { toProduct } from '../model/to-product';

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

export const productQueryOptions = (article: number) =>
  queryOptions({
    queryKey: ['product', article],
    queryFn: ({ client, signal }) => loadProduct(article, client, signal),
    // Shown instantly on the next visit, then revalidated in the background once stale.
    meta: { persist: true },
    // Not found and timeouts aren't retried: see shouldRetryRequest.
    retry: shouldRetryRequest,
  });
