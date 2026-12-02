import { useCallback, useSyncExternalStore } from 'react';

// pushState/replaceState don't emit events, so our own updates notify subscribers directly.
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  window.addEventListener('popstate', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('popstate', listener);
  };
};

type SetSearchParamsOptions = {
  /** Replace the current history entry instead of adding one (e.g. while typing). */
  replace?: boolean;
};

/**
 * Updates several URL search params in one history entry: `null` removes a param, others are
 * kept. Subscribed components re-render.
 */
export function setSearchParams(
  patch: Record<string, string | null>,
  { replace = false }: SetSearchParamsOptions = {},
) {
  const url = new URL(window.location.href);
  for (const [name, value] of Object.entries(patch)) {
    if (value === null) url.searchParams.delete(name);
    else url.searchParams.set(name, value);
  }
  if (url.href === window.location.href) return;

  window.history[replace ? 'replaceState' : 'pushState'](window.history.state, '', url);
  listeners.forEach((listener) => {
    listener();
  });
}

/**
 * A single URL search param as React state: shareable links and back/forward navigation,
 * without a router for a one-page app.
 */
export function useSearchParam(name: string) {
  const value = useSyncExternalStore(subscribe, () =>
    new URLSearchParams(window.location.search).get(name),
  );

  const setValue = useCallback(
    (next: string | null, options?: SetSearchParamsOptions) => {
      setSearchParams({ [name]: next }, options);
    },
    [name],
  );

  return [value, setValue] as const;
}
