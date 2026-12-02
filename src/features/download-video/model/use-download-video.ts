import { notifications } from '@mantine/notifications';
import { useQueryClient } from '@tanstack/react-query';

import type { Product } from '@/entities/product';
import { isAbortError } from '@/shared/lib/async';
import { classifyNetworkError, saveFile } from '@/shared/lib/download';
import { formatBytes } from '@/shared/lib/format';
import { UnsupportedPlaylistError } from '@/shared/lib/hls';
import { mediaCache, mediaCacheQueryKey } from '@/shared/lib/media-cache';
import { useCancellableMutation } from '@/shared/lib/query';

import {
  downloadVideo,
  type VideoDownloadProgress,
  type VideoFile,
  VideoUnavailableError,
} from './download-video';

const describeError = (error: unknown) => {
  if (error instanceof VideoUnavailableError) return 'Видео нет ни в одном из качеств';
  if (error instanceof UnsupportedPlaylistError) return 'Этот формат видео не поддерживается';
  switch (classifyNetworkError(error)) {
    case 'not-found':
      return 'Части видео нет на сервере Wildberries';
    case 'unreachable':
      return 'Нет связи с сервером Wildberries: проверьте подключение или VPN';
    case 'other':
      return 'Попробуйте ещё раз';
  }
};

/** Downloads the product video as an MP4 and hands it to the browser. */
export function useDownloadVideo() {
  const queryClient = useQueryClient();

  return useCancellableMutation<{ product: Product }, VideoFile, VideoDownloadProgress>({
    mutationFn: async ({ product }, { signal, onProgress }) => {
      const video = await downloadVideo(product, { signal, onProgress, cache: mediaCache });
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
        message: describeError(error),
      });
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: mediaCacheQueryKey }),
  });
}
