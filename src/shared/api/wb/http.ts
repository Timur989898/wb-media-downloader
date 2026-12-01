import { HttpError } from '@/shared/lib/download';

/**
 * GETs JSON from the CDN. `cache: 'no-cache'` makes the browser revalidate its copy (the CDN sends
 * max-age=86400 and an ETag), so a refetch sees updates at the cost of a cheap 304, not a day late.
 */
export async function fetchJson(url: string, signal?: AbortSignal): Promise<unknown> {
  const response = await fetch(url, { signal: signal ?? null, cache: 'no-cache' });
  if (!response.ok) {
    throw new HttpError(response.status, url);
  }
  return response.json();
}
