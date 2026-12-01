import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { useSearchParam } from './use-search-param';

describe('useSearchParam', () => {
  afterEach(() => window.history.replaceState(null, '', '/'));

  it('reads the current value from the URL', () => {
    window.history.replaceState(null, '', '/?article=42');

    const { result } = renderHook(() => useSearchParam('article'));

    expect(result.current[0]).toBe('42');
  });

  it('updates the URL, keeping other params, and removes the param on null', () => {
    window.history.replaceState(null, '', '/?tab=photos');
    const { result } = renderHook(() => useSearchParam('article'));

    act(() => result.current[1]('42'));
    expect(result.current[0]).toBe('42');
    expect(window.location.search).toBe('?tab=photos&article=42');

    act(() => result.current[1](null));
    expect(result.current[0]).toBeNull();
    expect(window.location.search).toBe('?tab=photos');
  });

  it('follows back/forward navigation', () => {
    const { result } = renderHook(() => useSearchParam('article'));
    act(() => result.current[1]('1'));
    act(() => result.current[1]('2'));

    act(() => {
      window.history.replaceState(null, '', '/?article=1');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });

    expect(result.current[0]).toBe('1');
  });
});
