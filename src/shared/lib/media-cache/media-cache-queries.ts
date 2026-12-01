import { queryOptions } from '@tanstack/react-query';

import { mediaCache } from './media-cache';

/** Invalidate this key after writing to or clearing the media cache. */
export const mediaCacheQueryKey = ['media-cache'] as const;

export const mediaCacheStatsQueryOptions = () =>
  queryOptions({
    queryKey: [...mediaCacheQueryKey, 'stats'],
    queryFn: () => mediaCache.getStats(),
    // Local data: works offline; refetch on focus to reflect downloads made in other tabs.
    networkMode: 'always',
    staleTime: 0,
    refetchOnWindowFocus: true,
  });
