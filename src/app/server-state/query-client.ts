import { QueryClient } from '@tanstack/react-query';

import { PERSIST_MAX_AGE } from './persistence';

const MINUTE = 60_000;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * MINUTE,
      // Must outlive the persisted cache, otherwise restored queries are garbage-collected
      // (and removed from storage) before anyone uses them.
      gcTime: PERSIST_MAX_AGE,
      retry: 2,
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: 0,
    },
  },
});
