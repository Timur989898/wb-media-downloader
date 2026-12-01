import { useQueryClient } from '@tanstack/react-query';

import type { Product, ProductPhoto } from '@/entities/product';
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
    onSettled: () => queryClient.invalidateQueries({ queryKey: mediaCacheQueryKey }),
  });
}
