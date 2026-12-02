import { Button, Group, Modal, SimpleGrid, Skeleton, Stack, Text, ThemeIcon } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { IconAlertTriangle, IconSearchOff } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';

import { ProductNotFoundError, productQueryOptions } from '@/entities/product';

import { ProductMedia } from './ProductMedia';
import classes from './ProductMediaDialog.module.css';

type ProductMediaDialogProps = {
  article: number;
  onClose: () => void;
};

/** Photos and video of a product, with selection and downloads. Mount with `key={article}`. */
export function ProductMediaDialog({ article, onClose }: ProductMediaDialogProps) {
  const isMobile = useMediaQuery('(max-width: 36em)');
  const query = useQuery(productQueryOptions(article));

  return (
    <Modal.Root opened onClose={onClose} fullScreen={isMobile} size="64rem" radius="lg">
      <Modal.Overlay backgroundOpacity={0.55} blur={3} />
      <Modal.Content>
        {query.data ? (
          <ProductMedia
            product={query.data}
            updatedAt={query.dataUpdatedAt}
            isRefreshing={query.isFetching}
            refreshFailed={query.isRefetchError}
            onRefresh={() => void query.refetch()}
          />
        ) : query.isError ? (
          <ErrorState
            article={article}
            notFound={query.error instanceof ProductNotFoundError}
            onRetry={() => void query.refetch()}
            onClose={onClose}
          />
        ) : (
          <LoadingState />
        )}
      </Modal.Content>
    </Modal.Root>
  );
}

function LoadingState() {
  return (
    <>
      <Modal.Header className={classes.header}>
        <Group justify="space-between" align="flex-start" wrap="nowrap">
          <Stack gap={8} flex={1}>
            <Modal.Title>
              <Skeleton height={22} width="60%" radius="sm" />
            </Modal.Title>
            <Skeleton height={14} width="35%" radius="sm" />
          </Stack>
          <Modal.CloseButton aria-label="Закрыть" />
        </Group>
      </Modal.Header>
      <Modal.Body className={classes.body} aria-busy>
        <SimpleGrid cols={{ base: 2, xs: 3, sm: 4, md: 5 }} spacing="xs" verticalSpacing="xs">
          {Array.from({ length: 10 }, (_, index) => (
            <Skeleton key={index} className={classes.skeletonTile} radius="md" />
          ))}
        </SimpleGrid>
      </Modal.Body>
    </>
  );
}

type ErrorStateProps = {
  article: number;
  notFound: boolean;
  onRetry: () => void;
  onClose: () => void;
};

function ErrorState({ article, notFound, onRetry, onClose }: ErrorStateProps) {
  return (
    <>
      <Modal.Header className={classes.header}>
        <Group justify="space-between" wrap="nowrap">
          <Modal.Title className={classes.title}>Артикул {article}</Modal.Title>
          <Modal.CloseButton aria-label="Закрыть" />
        </Group>
      </Modal.Header>
      <Modal.Body className={classes.body}>
        <Stack align="center" ta="center" gap="xs" py="xl">
          <ThemeIcon size={56} radius="xl" variant="light" color={notFound ? 'gray' : 'red'}>
            {notFound ? <IconSearchOff size={28} /> : <IconAlertTriangle size={28} />}
          </ThemeIcon>
          <Text fw={600} size="lg">
            {notFound ? 'Товар не найден' : 'Не удалось загрузить карточку'}
          </Text>
          <Text c="dimmed" maw={420}>
            {notFound
              ? 'Проверьте артикул: у Wildberries нет карточки с таким номером.'
              : 'Проверьте соединение. Если Wildberries недоступен в вашем регионе, понадобится VPN.'}
          </Text>
          <Group mt="sm">
            {!notFound && <Button onClick={onRetry}>Повторить</Button>}
            <Button variant="default" onClick={onClose}>
              Закрыть
            </Button>
          </Group>
        </Stack>
      </Modal.Body>
    </>
  );
}
