import type { Product, ProductPhoto } from '@/entities/product';
import { type BlobStore, downloadFiles, type DownloadProgress } from '@/shared/lib/download';
import { createZip } from '@/shared/lib/zip';

const EXTENSIONS: Record<string, string> = {
  'image/webp': 'webp',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/avif': 'avif',
};

/** `604174866_03.webp`: sorted the same way in any file manager. */
export const photoFileName = (article: number, index: number, mimeType: string) =>
  `${article}_${String(index).padStart(2, '0')}.${EXTENSIONS[mimeType] ?? 'webp'}`;

export type PhotosArchive = {
  zip: Blob;
  fileName: string;
  savedCount: number;
  /** Photos that couldn't be downloaded and are missing from the archive. */
  failedIndexes: number[];
};

type DownloadPhotosOptions = {
  signal?: AbortSignal | undefined;
  onProgress?: ((progress: DownloadProgress) => void) | undefined;
  cache?: BlobStore | undefined;
};

/**
 * Downloads the chosen photos in their best quality and packs them into a zip. A photo that
 * fails doesn't sink the archive: it's reported in `failedIndexes` instead.
 */
export async function downloadPhotos(
  product: Product,
  photos: readonly ProductPhoto[],
  { signal, onProgress, cache }: DownloadPhotosOptions = {},
): Promise<PhotosArchive> {
  const results = await downloadFiles(
    photos.map((photo) => ({
      urls: photo.originalUrls,
      // Versioned: a replaced photo keeps its URL on WB but gets a new cache entry here.
      cacheKey: `photo:${product.source}:${product.article}:${product.version}:${photo.index}`,
    })),
    { signal, onProgress, cache },
  );

  const entries: { name: string; blob: Blob }[] = [];
  const failedIndexes: number[] = [];
  const errors: unknown[] = [];
  photos.forEach(({ index }, position) => {
    const result = results[position];
    if (result?.status === 'fulfilled') {
      entries.push({
        name: photoFileName(product.article, index, result.value.type),
        blob: result.value,
      });
    } else {
      failedIndexes.push(index);
      errors.push(result?.reason);
    }
  });

  if (entries.length === 0) {
    throw new Error('None of the photos could be downloaded', { cause: errors[0] });
  }

  return {
    zip: await createZip(entries),
    fileName: `${product.article}_photos.zip`,
    savedCount: entries.length,
    failedIndexes,
  };
}
