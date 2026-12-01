import { Group, Text } from '@mantine/core';
import { IconDatabase } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';

import { formatBytes } from '@/shared/lib/format';
import { mediaCacheStatsQueryOptions } from '@/shared/lib/media-cache';
import { ConfirmButton } from '@/shared/ui';

import { useClearMediaCache } from '../model/use-clear-media-cache';

/** Shows how much space downloaded media takes in the browser and lets the user free it. */
export function MediaCacheControl() {
  const { data: stats } = useQuery(mediaCacheStatsQueryOptions());
  const clearCache = useClearMediaCache();

  if (!stats) return null;

  const isEmpty = stats.entryCount === 0;

  return (
    <Group justify="space-between" gap="xs" mih={30}>
      <Group gap={8} wrap="nowrap">
        <IconDatabase size={16} stroke={1.5} aria-hidden />
        <Text size="sm" c="dimmed">
          {isEmpty
            ? 'Кэш скачанных файлов пуст'
            : `Кэш скачанных файлов: ${formatBytes(stats.totalBytes)} из ${formatBytes(stats.maxBytes)}`}
        </Text>
      </Group>
      {!isEmpty && (
        <ConfirmButton
          size="xs"
          confirmLabel="Точно очистить?"
          onConfirm={() => clearCache.mutate()}
          loading={clearCache.isPending}
        >
          Очистить кэш
        </ConfirmButton>
      )}
    </Group>
  );
}
