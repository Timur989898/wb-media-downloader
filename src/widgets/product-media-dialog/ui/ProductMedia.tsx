import { useId } from 'react';
import { ActionIcon, Button, Group, Modal, Stack, Text } from '@mantine/core';
import { IconDownload, IconPhotoOff, IconRefresh, IconVideo } from '@tabler/icons-react';

import { PhotosDownloadStatus, useDownloadPhotos } from '@/features/download-photos';
import { useDownloadVideo } from '@/features/download-video';
import { VideoPreview } from '@/features/preview-video';
import { PhotoGrid, SelectAllCheckbox, usePhotoSelection } from '@/features/select-photos';
import { type Product, VideoLoadStatus } from '@/entities/product';
import { formatDateTime, formatRelativeTime } from '@/shared/lib/format';
import { useNow } from '@/shared/lib/time';

import { useCardUpdateNotice, useRecordViewedProduct } from '../model/use-product-side-effects';
import classes from './ProductMediaDialog.module.css';

type ProductMediaProps = {
  product: Product;
  /** When the card data was fetched; the user can refresh it on demand. */
  updatedAt: number;
  isRefreshing: boolean;
  refreshFailed: boolean;
  onRefresh: () => void;
};

export function ProductMedia({
  product,
  updatedAt,
  isRefreshing,
  refreshFailed,
  onRefresh,
}: ProductMediaProps) {
  const now = useNow();
  const videoTitleId = useId();
  const selection = usePhotoSelection(product.photos);
  const photosDownload = useDownloadPhotos();
  const videoDownload = useDownloadVideo();
  useRecordViewedProduct(product);
  useCardUpdateNotice(product);

  // The label keeps its text while refreshing (the spinning icon says it): a shorter
  // "обновляем…" made the line rewrap and the header jump on phones.
  const freshness = refreshFailed
    ? 'не удалось обновить'
    : `обновлено ${formatRelativeTime(updatedAt, now)}`;

  return (
    <>
      <Modal.Header className={classes.header}>
        <Group justify="space-between" align="flex-start" wrap="nowrap" gap="sm">
          <Stack gap={2} miw={0}>
            <Modal.Title className={classes.title}>
              {product.title ?? `Товар ${product.article}`}
            </Modal.Title>
            <Group className={classes.meta} wrap="wrap">
              <Text size="sm" c="dimmed">
                {product.brand && `${product.brand} · `}арт. {product.article}
              </Text>
              <Group gap={2} wrap="nowrap" className={classes.freshness} aria-busy={isRefreshing}>
                <Text
                  size="sm"
                  c={refreshFailed ? 'red' : 'dimmed'}
                  title={`Данные от ${formatDateTime(updatedAt)}`}
                >
                  {freshness}
                </Text>
                <ActionIcon
                  variant="subtle"
                  color="gray"
                  size="sm"
                  aria-label="Обновить данные карточки"
                  onClick={onRefresh}
                  disabled={isRefreshing}
                >
                  <IconRefresh
                    size={16}
                    className={classes.refreshIcon}
                    data-fetching={isRefreshing || undefined}
                  />
                </ActionIcon>
              </Group>
            </Group>
          </Stack>
          <Modal.CloseButton aria-label="Закрыть" />
        </Group>

        <Group justify="space-between" gap="sm">
          {product.photos.length > 0 ? (
            <SelectAllCheckbox total={product.photos.length} selection={selection} />
          ) : (
            <span />
          )}
          <div className={classes.actions}>
            <Button
              // The dialog focuses the main action on open, not the first control in the header.
              data-autofocus
              leftSection={<IconDownload size={18} />}
              disabled={selection.selected.length === 0 || photosDownload.isPending}
              onClick={() => photosDownload.mutate({ product, photos: selection.selected })}
            >
              Скачать фото
              {selection.selected.length > 0 && ` (${selection.selected.length})`}
            </Button>
            <Button
              variant="light"
              leftSection={<IconVideo size={18} />}
              disabled={!product.video || videoDownload.isPending}
              title={product.video ? undefined : 'У товара нет видео'}
              onClick={() => videoDownload.mutate({ product })}
            >
              Скачать видео
            </Button>
          </div>
        </Group>

        {photosDownload.isPending && (
          <PhotosDownloadStatus
            progress={photosDownload.progress}
            onCancel={photosDownload.cancel}
          />
        )}
        {videoDownload.isPending && (
          <VideoLoadStatus progress={videoDownload.progress} onCancel={videoDownload.cancel} />
        )}
      </Modal.Header>

      <Modal.Body className={classes.body}>
        <Stack gap="lg">
          {product.video && (
            <Stack component="section" gap="xs" aria-labelledby={videoTitleId}>
              <Text id={videoTitleId} fw={600} size="sm">
                Видео
              </Text>
              <VideoPreview product={product} />
            </Stack>
          )}

          <Stack component="section" gap="xs" aria-label="Фото">
            {product.video && product.photos.length > 0 && (
              <Text fw={600} size="sm">
                Фото · {product.photos.length}
              </Text>
            )}
            {product.photos.length > 0 ? (
              <PhotoGrid photos={product.photos} selection={selection} />
            ) : (
              <Stack align="center" gap={6} py="xl" c="dimmed">
                <IconPhotoOff size={32} stroke={1.5} aria-hidden />
                <Text>У товара нет фото</Text>
              </Stack>
            )}
          </Stack>
        </Stack>
      </Modal.Body>
    </>
  );
}
