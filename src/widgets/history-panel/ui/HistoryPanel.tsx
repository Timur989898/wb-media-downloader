import { useId } from 'react';
import {
  Badge,
  Divider,
  Group,
  Paper,
  SimpleGrid,
  Stack,
  Text,
  ThemeIcon,
  Title,
} from '@mantine/core';
import { IconHistory, IconTrash } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';

import { MediaCacheControl } from '@/features/manage-media-cache';
import {
  HistoryCard,
  historyQueryOptions,
  useClearHistory,
  useRemoveHistoryEntry,
} from '@/entities/history';
import { firstPhotoThumbnailUrl, mediaRoutesQueryOptions } from '@/entities/product';
import type { DataSource } from '@/shared/api';
import { ConfirmButton } from '@/shared/ui';

type HistoryPanelProps = {
  onOpen: (nm: number, source: DataSource) => void;
};

export function HistoryPanel({ onOpen }: HistoryPanelProps) {
  const titleId = useId();
  const { data: entries } = useQuery(historyQueryOptions());
  // WB thumbnails need the route map. It comes from the persisted cache or the WB availability
  // check; the history only reads it and never sends a request of its own.
  const { data: routes } = useQuery({ ...mediaRoutesQueryOptions(), enabled: false });
  const removeEntry = useRemoveHistoryEntry();
  const clearHistory = useClearHistory();

  // IndexedDB answers within milliseconds: a loading skeleton would only flash.
  if (!entries) return null;

  return (
    <Paper
      component="section"
      aria-labelledby={titleId}
      withBorder
      radius="lg"
      p={{ base: 'md', sm: 'lg' }}
    >
      <Group justify="space-between" mb="md" mih={30}>
        <Group gap="xs">
          <Title id={titleId} order={2} size="h4">
            История
          </Title>
          {entries.length > 0 && (
            <Badge variant="light" color="gray" size="sm">
              {entries.length}
            </Badge>
          )}
        </Group>
        {entries.length > 0 && (
          <ConfirmButton
            size="xs"
            leftSection={<IconTrash size={14} />}
            confirmLabel="Точно очистить?"
            onConfirm={() => clearHistory.mutate()}
            loading={clearHistory.isPending}
          >
            Очистить историю
          </ConfirmButton>
        )}
      </Group>

      {entries.length === 0 ? (
        <Stack align="center" gap={6} py="lg" ta="center">
          <ThemeIcon size={48} radius="xl" variant="light" color="gray" aria-hidden>
            <IconHistory size={24} stroke={1.5} />
          </ThemeIcon>
          <Text fw={500}>Пока пусто</Text>
          <Text size="sm" c="dimmed" maw={380}>
            Здесь появятся товары, которые вы открывали, чтобы вернуться к ним в один клик.
          </Text>
        </Stack>
      ) : (
        <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
          {entries.map((entry) => (
            <HistoryCard
              key={entry.nm}
              entry={entry}
              thumbnailUrl={
                entry.photoCount > 0
                  ? firstPhotoThumbnailUrl(
                      { source: entry.source, article: entry.nm, version: entry.mediaVersion },
                      routes,
                    )
                  : null
              }
              onOpen={onOpen}
              onRemove={(nm) => removeEntry.mutate(nm)}
            />
          ))}
        </SimpleGrid>
      )}

      <Divider my="md" />
      <MediaCacheControl />
    </Paper>
  );
}
