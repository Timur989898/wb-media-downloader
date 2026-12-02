import { useMemo, useRef, useState } from 'react';

import type { ProductPhoto } from '@/entities/product';

type ToggleOptions = {
  /** Shift-click: apply the new state to the whole range since the previous click. */
  extend?: boolean;
};

export function usePhotoSelection(photos: readonly ProductPhoto[]) {
  // Tracks what the user unchecked rather than what is checked: photos start selected, so
  // photos added by a card refresh are selected and removed ones drop out by themselves.
  const [deselected, setDeselected] = useState<ReadonlySet<number>>(() => new Set());
  const anchorRef = useRef<number | null>(null);

  const selected = useMemo(
    () => photos.filter((photo) => !deselected.has(photo.index)),
    [photos, deselected],
  );

  const setMany = (indexes: readonly number[], value: boolean) => {
    setDeselected((previous) => {
      const next = new Set(previous);
      for (const index of indexes) {
        if (value) next.delete(index);
        else next.add(index);
      }
      return next;
    });
  };

  const toggle = (index: number, { extend = false }: ToggleOptions = {}) => {
    const value = deselected.has(index);
    const anchor = anchorRef.current;
    const range =
      extend && anchor !== null
        ? photos
            .map((photo) => photo.index)
            .filter((i) => i >= Math.min(anchor, index) && i <= Math.max(anchor, index))
        : [index];

    setMany(range, value);
    anchorRef.current = index;
  };

  const setAll = (value: boolean) => {
    setDeselected(value ? new Set() : new Set(photos.map((photo) => photo.index)));
    anchorRef.current = null;
  };

  return {
    selected,
    isSelected: (index: number) => !deselected.has(index),
    toggle,
    setAll,
    allSelected: photos.length > 0 && selected.length === photos.length,
    someSelected: selected.length > 0 && selected.length < photos.length,
  };
}

export type PhotoSelection = ReturnType<typeof usePhotoSelection>;
