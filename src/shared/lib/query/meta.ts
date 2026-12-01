import { defaultShouldDehydrateQuery, type Query } from '@tanstack/react-query';

export type AppQueryMeta = {
  /**
   * Keep this query's data in IndexedDB between visits (restored on page load).
   * Opt-in: only data that is useful across sessions and safe to show while revalidating.
   */
  persist?: boolean;
};

declare module '@tanstack/react-query' {
  // Module augmentation only works with interfaces.
  // eslint-disable-next-line @typescript-eslint/consistent-type-definitions
  interface Register {
    queryMeta: AppQueryMeta;
  }
}

/** Persists only successful queries that explicitly opted in via `meta.persist`. */
export const shouldPersistQuery = (query: Query) =>
  defaultShouldDehydrateQuery(query) && query.meta?.persist === true;
