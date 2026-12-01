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

type SetSearchParamOptions = {
  /** Replace the current history entry instead of adding one (e.g. while typing). */
  replace?: boolean;
};

/**
 * A single URL search param as React state: shareable links and back/forward navigation,
 * without a router for a one-page app.
 */
export function useSearchParam(name: string) {
  const value = useSyncExternalStore(subscribe, () =>
    new URLSearchParams(window.location.search).get(name),
  );

  const setValue = useCallback(
    (next: string | null, { replace = false }: SetSearchParamOptions = {}) => {
      const url = new URL(window.location.href);
      if (next === null) {
        url.searchParams.delete(name);
      } else {
        url.searchParams.set(name, next);
      }
      if (url.href === window.location.href) return;

      window.history[replace ? 'replaceState' : 'pushState'](window.history.state, '', url);
      listeners.forEach((listener) => {
        listener();
      });
    },
    [name],
  );

  return [value, setValue] as const;
}
