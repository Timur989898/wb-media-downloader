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
import { mediaCache, mediaCacheQueryKey } from '@/shared/lib/media-cache';
import { useCancellableMutation } from '@/shared/lib/query';

/**
 * Loads the product video for playback. It goes through the media cache, so downloading the
 * video after watching it is instant.
 */
export function useVideoPreview() {
  const queryClient = useQueryClient();

  return useCancellableMutation<{ product: Product }, VideoFile, VideoLoadProgress>({
    mutationFn: ({ product }, { signal, onProgress }) =>
      loadProductVideo(product, { signal, onProgress, cache: mediaCache }),
    onError: (error) => {
      if (isAbortError(error)) return;
      notifications.show({
        color: 'red',
        title: 'Не удалось загрузить видео',
        message: describeVideoError(error),
      });
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: mediaCacheQueryKey }),
  });
}
