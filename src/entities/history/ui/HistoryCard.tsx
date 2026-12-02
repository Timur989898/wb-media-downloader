import { useState } from 'react';
import { Badge, CloseButton, Group, Text, UnstyledButton } from '@mantine/core';
import { IconPhoto, IconVideo } from '@tabler/icons-react';

import { formatDateTime, formatRelativeTime } from '@/shared/lib/format';

import type { HistoryEntry } from '../model/types';
import classes from './HistoryCard.module.css';

type HistoryCardProps = {
  entry: HistoryEntry;
  /** The product's first photo; the placeholder stays while it loads or if it can't. */
  thumbnailUrl: string | null;
  onOpen: (nm: number, source: HistoryEntry['source']) => void;
  onRemove: (nm: number) => void;
};

export function HistoryCard({ entry, thumbnailUrl, onOpen, onRemove }: HistoryCardProps) {
  const title = entry.title ?? `Товар ${entry.nm}`;

  return (
    <div className={classes.card}>
      <UnstyledButton className={classes.open} onClick={() => onOpen(entry.nm, entry.source)}>
        <Thumbnail key={thumbnailUrl} url={thumbnailUrl} />

        <div className={classes.body}>
          <Text fw={600} size="sm" lineClamp={2}>
            {title}
          </Text>
          <Text size="xs" c="dimmed" truncate>
            {entry.brand && `${entry.brand} · `}арт. {entry.nm}
          </Text>
          <Group gap={6} mt={8}>
            <Badge size="sm" variant="light" color="gray" leftSection={<IconPhoto size={12} />}>
              {entry.photoCount} фото
            </Badge>
            {entry.source === 'demo' && (
              <Badge size="sm" variant="outline" color="orange">
                демо
              </Badge>
            )}
            {entry.hasVideo && (
              <Badge size="sm" variant="light" leftSection={<IconVideo size={12} />}>
                видео
              </Badge>
            )}
            {/* Pushed to the right; on narrow cards it wraps and stays right-aligned. */}
            <Text
              component="time"
              dateTime={new Date(entry.lastViewedAt).toISOString()}
              title={formatDateTime(entry.lastViewedAt)}
              size="xs"
              c="dimmed"
              ml="auto"
              className={classes.time}
            >
              {formatRelativeTime(entry.lastViewedAt)}
            </Text>
          </Group>
        </div>
      </UnstyledButton>

      {/* A sibling, not a child: nested interactive elements break keyboard and screen reader use. */}
      <CloseButton
        className={classes.remove}
        size="sm"
        aria-label={`Удалить «${title}» из истории`}
        onClick={() => onRemove(entry.nm)}
      />
    </div>
  );
}

/** Keyed by URL by the caller, so a new URL gets a fresh attempt. */
function Thumbnail({ url }: { url: string | null }) {
  const [failed, setFailed] = useState(false);

  return (
    <div className={classes.thumbnail} aria-hidden>
      <IconPhoto size={22} stroke={1.5} />
      {url && !failed && (
        <img
          className={classes.thumbnailImage}
          src={url}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
        />
      )}
    </div>
  );
}
