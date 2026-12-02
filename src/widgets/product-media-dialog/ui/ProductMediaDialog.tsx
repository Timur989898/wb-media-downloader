import type { ReactNode } from 'react';
import { Button, Group, Modal, SimpleGrid, Skeleton, Stack, Text, ThemeIcon } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { IconAlertTriangle, IconSearchOff } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';

import { ProductNotFoundError, productQueryOptions } from '@/entities/product';
import type { DataSource } from '@/shared/api';
import { ErrorBoundary } from '@/shared/ui';

import { ProductMedia } from './ProductMedia';
import classes from './ProductMediaDialog.module.css';

type ProductMediaDialogProps = {
  article: number;
  source: DataSource;
  onClose: () => void;
};

const useProductQuery = (article: number, source: DataSource) =>
  useQuery(productQueryOptions(article, source));

/** Photos and video of a product, with selection and downloads. Mount with `key={article}`. */
export function ProductMediaDialog({ article, source, onClose }: ProductMediaDialogProps) {
  const isMobile = useMediaQuery('(max-width: 36em)');
  const query = useProductQuery(article, source);

  return (
    <Modal.Root opened onClose={onClose} fullScreen={isMobile} size="64rem" radius="lg">
      <Modal.Overlay backgroundOpacity={0.55} blur={3} />
      <Modal.Content>
        <ErrorBoundary
          fallback={({ reset }) => (
            <MessageState
              title={`Артикул ${article}`}
              icon={<IconAlertTriangle size={28} />}
              color="red"
              heading="Не удалось показать товар"
              text="Что-то пошло не так при отображении карточки."
              actions={[
                { label: 'Попробовать снова', onClick: reset },
                { label: 'Закрыть', onClick: onClose, variant: 'default' },
              ]}
            />
          )}
        >
          <DialogBody article={article} source={source} query={query} onClose={onClose} />
        </ErrorBoundary>
      </Modal.Content>
    </Modal.Root>
  );
}

type DialogBodyProps = {
  article: number;
  source: DataSource;
  query: ReturnType<typeof useProductQuery>;
  onClose: () => void;
};

function DialogBody({ article, source, query, onClose }: DialogBodyProps) {
  if (query.data) {
    return (
      <ProductMedia
        product={query.data}
        updatedAt={query.dataUpdatedAt}
        isRefreshing={query.isFetching}
        refreshFailed={query.isRefetchError}
        onRefresh={() => void query.refetch()}
      />
    );
  }
  if (query.isError) {
    return (
      <ErrorState
        article={article}
        source={source}
        notFound={query.error instanceof ProductNotFoundError}
        onRetry={() => void query.refetch()}
        onClose={onClose}
      />
    );
  }
  return <LoadingState />;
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

type MessageAction = {
  label: string;
  onClick: () => void;
  variant?: 'filled' | 'default';
};

type MessageStateProps = {
  title: string;
  icon: ReactNode;
  color: string;
  heading: string;
  text: string;
  actions: MessageAction[];
};

/** A header plus a centered message with actions: errors and other non-content states. */
function MessageState({ title, icon, color, heading, text, actions }: MessageStateProps) {
  return (
    <>
      <Modal.Header className={classes.header}>
        <Group justify="space-between" wrap="nowrap">
          <Modal.Title className={classes.title}>{title}</Modal.Title>
          <Modal.CloseButton aria-label="Закрыть" />
        </Group>
      </Modal.Header>
      <Modal.Body className={classes.body}>
        <Stack align="center" ta="center" gap="xs" py="xl">
          <ThemeIcon size={56} radius="xl" variant="light" color={color}>
            {icon}
          </ThemeIcon>
          <Text fw={600} size="lg">
            {heading}
          </Text>
          <Text c="dimmed" maw={440}>
            {text}
          </Text>
          <Group mt="sm" justify="center">
            {actions.map(({ label, onClick, variant = 'filled' }) => (
              <Button key={label} variant={variant} onClick={onClick}>
                {label}
              </Button>
            ))}
          </Group>
        </Stack>
      </Modal.Body>
    </>
  );
}

type ErrorStateProps = {
  article: number;
  source: DataSource;
  notFound: boolean;
  onRetry: () => void;
  onClose: () => void;
};

function ErrorState({ article, source, notFound, onRetry, onClose }: ErrorStateProps) {
  const close: MessageAction = { label: 'Закрыть', onClick: onClose, variant: 'default' };
  return notFound ? (
    <MessageState
      title={`Артикул ${article}`}
      icon={<IconSearchOff size={28} />}
      color="gray"
      heading="Товар не найден"
      text={
        source === 'demo'
          ? 'В демо-режиме доступны только товары-примеры: выберите один из них на главной.'
          : 'Проверьте артикул: у Wildberries нет карточки с таким номером.'
      }
      actions={[close]}
    />
  ) : (
    <MessageState
      title={`Артикул ${article}`}
      icon={<IconAlertTriangle size={28} />}
      color="red"
      heading="Не удалось загрузить карточку"
      text="Проверьте соединение. Если Wildberries недоступен в вашем регионе, понадобится VPN."
      actions={[{ label: 'Повторить', onClick: onRetry }, close]}
    />
  );
}
