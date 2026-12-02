import { Checkbox, SimpleGrid } from '@mantine/core';

import type { ProductPhoto } from '@/entities/product';

import type { PhotoSelection } from '../model/use-photo-selection';
import classes from './PhotoGrid.module.css';

type PhotoGridProps = {
  photos: readonly ProductPhoto[];
  selection: Pick<PhotoSelection, 'isSelected' | 'toggle'>;
};

/** Photo thumbnails as checkboxes: click or Space toggles, Shift selects a range. */
export function PhotoGrid({ photos, selection }: PhotoGridProps) {
  return (
    <SimpleGrid cols={{ base: 2, xs: 3, sm: 4, md: 5 }} spacing="xs" verticalSpacing="xs">
      {photos.map(({ index, thumbnailUrl }) => {
        const selected = selection.isSelected(index);
        return (
          <label key={index} className={classes.tile} data-selected={selected || undefined}>
            <input
              type="checkbox"
              className={classes.input}
              checked={selected}
              aria-label={`Фото ${index}`}
              onChange={(event) => {
                // Checkbox changes come from a click (also for Space), which carries Shift.
                const { nativeEvent } = event;
                selection.toggle(index, {
                  extend: nativeEvent instanceof MouseEvent && nativeEvent.shiftKey,
                });
              }}
            />
            <img
              className={classes.image}
              src={thumbnailUrl}
              alt=""
              width={246}
              height={328}
              loading="lazy"
              decoding="async"
            />
            <Checkbox.Indicator className={classes.indicator} checked={selected} />
            <span className={classes.number} aria-hidden>
              {index}
            </span>
          </label>
        );
      })}
    </SimpleGrid>
  );
}
