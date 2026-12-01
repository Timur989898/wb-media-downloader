import { useQueryClient } from '@tanstack/react-query';

import type { Product } from '@/entities/product';
import { saveFile } from '@/shared/lib/download';
import { mediaCache, mediaCacheQueryKey } from '@/shared/lib/media-cache';
import { useCancellableMutation } from '@/shared/lib/query';

import { downloadVideo, type VideoDownloadProgress, type VideoFile } from './download-video';

/** Downloads the product video as an MP4 and hands it to the browser. */
export function useDownloadVideo() {
  const queryClient = useQueryClient();

  return useCancellableMutation<{ product: Product }, VideoFile, VideoDownloadProgress>({
    mutationFn: async ({ product }, { signal, onProgress }) => {
      const video = await downloadVideo(product, { signal, onProgress, cache: mediaCache });
      saveFile(video.file, video.fileName);
      return video;
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: mediaCacheQueryKey }),
  });
}
