import { Button, Group, Paper, Skeleton, Stack, Text, ThemeIcon } from '@mantine/core';
import { IconFlask } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';

import { demoCatalogQueryOptions } from '@/entities/product';

type DemoModeBannerProps = {
  onOpen: (article: number) => void;
  onExit: () => void;
};

/** Explains the demo mode and offers its products, since only they can be opened in it. */
export function DemoModeBanner({ onOpen, onExit }: DemoModeBannerProps) {
  const catalog = useQuery(demoCatalogQueryOptions());

  return (
    <Paper withBorder radius="lg" p={{ base: 'md', sm: 'lg' }}>
      <Stack gap="sm">
        <Group justify="space-between" align="flex-start" wrap="nowrap" gap="sm">
          <Group gap="sm" wrap="nowrap" align="flex-start">
            <ThemeIcon size={40} radius="md" variant="light" aria-hidden>
              <IconFlask size={22} stroke={1.75} />
            </ThemeIcon>
            <div>
              <Text fw={600}>Демо-режим</Text>
              <Text size="sm" c="dimmed">
                Товары-примеры хранятся на этом сайте, поэтому всё работает без доступа к
                Wildberries. Фото и видео сгенерированы для демонстрации.
              </Text>
            </div>
          </Group>
          <Button variant="subtle" color="gray" size="xs" onClick={onExit}>
            Выйти из демо
          </Button>
        </Group>

        <Group gap="xs">
          {catalog.data?.map((product) => (
            <Button
              key={product.article}
              variant="light"
              size="xs"
              radius="xl"
              onClick={() => onOpen(product.article)}
              title={`арт. ${product.article}`}
            >
              {product.title}
            </Button>
          ))}
          {catalog.isPending &&
            Array.from({ length: 4 }, (_, index) => (
              <Skeleton key={index} height={30} width={140} radius="xl" />
            ))}
          {catalog.isError && (
            <Text size="sm" c="red">
              Не удалось загрузить примеры товаров
            </Text>
          )}
        </Group>
      </Stack>
    </Paper>
  );
}
