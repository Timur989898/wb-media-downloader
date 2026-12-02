import { useState } from 'react';
import { Checkbox, SimpleGrid, Stack, Text } from '@mantine/core';
import { IconPhotoOff } from '@tabler/icons-react';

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
      {photos.map((photo) => (
        // Keyed by URL too: a card update can bring a new thumbnail for the same position.
        <PhotoTile
          key={`${photo.index}:${photo.thumbnailUrl}`}
          photo={photo}
          selected={selection.isSelected(photo.index)}
          onToggle={(extend) => selection.toggle(photo.index, { extend })}
        />
      ))}
    </SimpleGrid>
  );
}

type PhotoTileProps = {
  photo: ProductPhoto;
  selected: boolean;
  onToggle: (extend: boolean) => void;
};

function PhotoTile({ photo, selected, onToggle }: PhotoTileProps) {
  // A missing thumbnail doesn't mean the original is missing, so the tile stays selectable.
  const [thumbnailFailed, setThumbnailFailed] = useState(false);

  return (
    <label className={classes.tile} data-selected={selected || undefined}>
      <input
        type="checkbox"
        className={classes.input}
        checked={selected}
        aria-label={`Фото ${photo.index}`}
        onChange={(event) => {
          // Checkbox changes come from a click (also for Space), which carries Shift.
          const { nativeEvent } = event;
          onToggle(nativeEvent instanceof MouseEvent && nativeEvent.shiftKey);
        }}
      />
      {thumbnailFailed ? (
        <Stack className={classes.placeholder} align="center" justify="center" gap={4}>
          <IconPhotoOff size={28} stroke={1.5} aria-hidden />
          <Text size="xs">Нет превью</Text>
        </Stack>
      ) : (
        <img
          className={classes.image}
          src={photo.thumbnailUrl}
          alt=""
          width={246}
          height={328}
          loading="lazy"
          decoding="async"
          onError={() => setThumbnailFailed(true)}
        />
      )}
      <Checkbox.Indicator className={classes.indicator} checked={selected} />
      <span className={classes.number} aria-hidden>
        {photo.index}
      </span>
    </label>
  );
}
