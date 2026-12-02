import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { ProductPhoto } from '@/entities/product';

import { usePhotoSelection } from './use-photo-selection';

const photos = (...indexes: number[]): ProductPhoto[] =>
  indexes.map((index) => ({
    index,
    thumbnailUrl: `thumb/${index}`,
    originalUrls: [`big/${index}`],
  }));

const selectedIndexes = (selection: { selected: ProductPhoto[] }) =>
  selection.selected.map((photo) => photo.index);

describe('usePhotoSelection', () => {
  it('starts with everything selected and toggles single photos', () => {
    const { result } = renderHook(() => usePhotoSelection(photos(1, 2, 3)));
    expect(result.current.allSelected).toBe(true);

    act(() => result.current.toggle(2));
    expect(selectedIndexes(result.current)).toEqual([1, 3]);
    expect(result.current.someSelected).toBe(true);

    act(() => result.current.toggle(2));
    expect(result.current.allSelected).toBe(true);
  });

  it('applies the new state to a range on shift-click', () => {
    const { result } = renderHook(() => usePhotoSelection(photos(1, 2, 3, 4, 5, 6)));

    act(() => result.current.toggle(2));
    act(() => result.current.toggle(5, { extend: true }));

    expect(selectedIndexes(result.current)).toEqual([1, 6]);
  });

  it('selects and clears everything', () => {
    const { result } = renderHook(() => usePhotoSelection(photos(1, 2, 3)));

    act(() => result.current.setAll(false));
    expect(result.current.selected).toEqual([]);
    expect(result.current.someSelected).toBe(false);

    act(() => result.current.setAll(true));
    expect(result.current.allSelected).toBe(true);
  });

  it('keeps the choice when the card updates: new photos selected, removed ones dropped', () => {
    const { result, rerender } = renderHook(({ list }) => usePhotoSelection(list), {
      initialProps: { list: photos(1, 2, 3) },
    });
    act(() => result.current.toggle(2));

    rerender({ list: photos(1, 2, 4) });

    expect(selectedIndexes(result.current)).toEqual([1, 4]);
  });
});
