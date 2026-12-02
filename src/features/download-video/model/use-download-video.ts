import { notifications } from '@mantine/notifications';
import { useQueryClient } from '@tanstack/react-query';

import {
  describeVideoError,
  loadProductVideo,
  type Product,
  type VideoFile,
  type VideoLoadProgress,
} from '@/entities/product';
import { isAbortError } from '@/shared/lib/async';
import { saveFile } from '@/shared/lib/download';
import { formatBytes } from '@/shared/lib/format';
import { mediaCache, mediaCacheQueryKey } from '@/shared/lib/media-cache';
import { useCancellableMutation } from '@/shared/lib/query';

/** Downloads the product video as an MP4 and hands it to the browser. */
export function useDownloadVideo() {
  const queryClient = useQueryClient();

  return useCancellableMutation<{ product: Product }, VideoFile, VideoLoadProgress>({
    mutationFn: async ({ product }, { signal, onProgress }) => {
      const video = await loadProductVideo(product, { signal, onProgress, cache: mediaCache });
      saveFile(video.file, video.fileName);
      return video;
    },
    onSuccess: ({ quality, file, fromCache }) => {
      notifications.show({
        color: 'teal',
        title: 'Видео сохранено',
        message: `${quality} · ${formatBytes(file.size)}${fromCache ? ' · из кэша' : ''}`,
      });
    },
    onError: (error) => {
      if (isAbortError(error)) return;
      notifications.show({
        color: 'red',
        title: 'Не удалось скачать видео',
        message: describeVideoError(error),
      });
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: mediaCacheQueryKey }),
  });
}
