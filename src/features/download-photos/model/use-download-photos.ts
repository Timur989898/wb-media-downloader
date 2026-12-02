import { notifications } from '@mantine/notifications';
import { useQueryClient } from '@tanstack/react-query';

import type { Product, ProductPhoto } from '@/entities/product';
import { isAbortError } from '@/shared/lib/async';
import { type DownloadProgress, saveFile } from '@/shared/lib/download';
import { mediaCache, mediaCacheQueryKey } from '@/shared/lib/media-cache';
import { useCancellableMutation } from '@/shared/lib/query';

import { downloadPhotos, type PhotosArchive } from './download-photos';

type Variables = { product: Product; photos: readonly ProductPhoto[] };

/** Downloads the chosen photos as a zip and hands it to the browser. */
export function useDownloadPhotos() {
  const queryClient = useQueryClient();

  return useCancellableMutation<Variables, PhotosArchive, DownloadProgress>({
    mutationFn: async ({ product, photos }, { signal, onProgress }) => {
      const archive = await downloadPhotos(product, photos, {
        signal,
        onProgress,
        cache: mediaCache,
      });
      saveFile(archive.zip, archive.fileName);
      return archive;
    },
    onSuccess: ({ savedCount, failedIndexes }) => {
      if (failedIndexes.length === 0) {
        notifications.show({
          color: 'teal',
          title: 'Архив сохранён',
          message: `${savedCount} фото`,
        });
      } else {
        notifications.show({
          color: 'yellow',
          title: `Сохранено ${savedCount} из ${savedCount + failedIndexes.length} фото`,
          message: `Не удалось скачать: ${failedIndexes.join(', ')}`,
        });
      }
    },
    onError: (error) => {
      if (isAbortError(error)) return;
      notifications.show({
        color: 'red',
        title: 'Не удалось скачать фото',
        message: 'Проверьте соединение и попробуйте ещё раз',
      });
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: mediaCacheQueryKey }),
  });
}
