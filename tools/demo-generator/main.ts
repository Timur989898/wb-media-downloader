import { remuxTsToMp4 } from '@/shared/lib/hls/remux-ts';

import { drawPhoto, drawVideoFrame, loadIcon } from './draw';
import { encodeAudio, encodeVideo } from './encode';
import { DEMO_DATA_UPDATED_AT, DEMO_PRODUCTS, type DemoProductDefinition } from './products';
import { type ElementaryFrame, TsMuxer } from './ts-muxer';

const PHOTO_SIZES = [
  { name: 'c246x328', width: 246, height: 328, quality: 0.8 },
  { name: 'big', width: 750, height: 1000, quality: 0.85 },
  { name: 'hq', width: 1125, height: 1500, quality: 0.88 },
] as const;

const VIDEO = {
  '1440p': { width: 1080, height: 1440 },
  '1080p': { width: 810, height: 1080 },
} as const;
const VIDEO_SECONDS = 6;
const SEGMENT_SECONDS = 2;
const FPS = 30;
/** WB segments start a bit after zero too; any positive offset works. */
const START_PTS = 126_000;

const log = (message: string) => {
  const output = document.querySelector('#log');
  if (output) output.textContent += `${message}\n`;
  // eslint-disable-next-line no-console -- progress log of a dev tool
  console.info(`[demo-generator] ${message}`);
};

async function save(path: string, body: BlobPart, type: string) {
  const response = await fetch(`/__demo-assets/${path}`, {
    method: 'POST',
    body: new Blob([body], { type }),
  });
  if (!response.ok) throw new Error(`Saving ${path} failed: ${response.status}`);
}

async function renderPhotos(product: DemoProductDefinition, icon: HTMLImageElement) {
  let bytes = 0;
  for (let index = 1; index <= product.photoCount; index += 1) {
    for (const size of PHOTO_SIZES) {
      if (
        size.name === 'hq' &&
        (!product.hqPhotos.includes(index) || product.missingHqFiles?.includes(index))
      ) {
        continue;
      }
      const canvas = new OffscreenCanvas(size.width, size.height);
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('2D canvas is not available');
      drawPhoto(ctx, size.width, size.height, product, icon, index);
      const blob = await canvas.convertToBlob({ type: 'image/webp', quality: size.quality });
      bytes += blob.size;
      await save(`${product.article}/images/${size.name}/${index}.webp`, blob, 'image/webp');
    }
  }
  return bytes;
}

const toFrames = (
  chunks: { data: Uint8Array; timestampUs: number; key: boolean }[],
): ElementaryFrame[] =>
  chunks.map((chunk) => ({
    data: chunk.data,
    pts: START_PTS + Math.round(chunk.timestampUs * 0.09),
    key: chunk.key,
  }));

async function renderVideo(
  product: DemoProductDefinition,
  icon: HTMLImageElement,
  quality: keyof typeof VIDEO,
) {
  const { width, height } = VIDEO[quality];
  const video = toFrames(
    await encodeVideo({
      width,
      height,
      fps: FPS,
      seconds: VIDEO_SECONDS,
      keyFrameEverySeconds: SEGMENT_SECONDS,
      drawFrame: (ctx, progress, seconds) =>
        drawVideoFrame(ctx, width, height, product, icon, progress, seconds),
    }),
  );
  const audio = toFrames(await encodeAudio(VIDEO_SECONDS));

  // One segment per key frame interval, audio split at the same points.
  const starts = video.filter((frame) => frame.key).map((frame) => frame.pts);
  const muxer = new TsMuxer();
  const segments = starts.map((start, i) => {
    const end = starts[i + 1] ?? Number.POSITIVE_INFINITY;
    const inRange = (frame: ElementaryFrame) => frame.pts >= start && frame.pts < end;
    return {
      duration: (Math.min(end, START_PTS + VIDEO_SECONDS * 90_000) - start) / 90_000,
      bytes: muxer.segment(video.filter(inRange), audio.filter(inRange)),
    };
  });

  const folder = `${product.article}/hls/${quality}`;
  const playlist = [
    '#EXTM3U',
    '#EXT-X-VERSION:3',
    `#EXT-X-TARGETDURATION:${SEGMENT_SECONDS}`,
    '#EXT-X-MEDIA-SEQUENCE:0',
    '#EXT-X-PLAYLIST-TYPE:VOD',
    ...segments.flatMap((segment, i) => [`#EXTINF:${segment.duration.toFixed(3)},`, `${i + 1}.ts`]),
    '#EXT-X-ENDLIST',
    '',
  ].join('\n');

  for (const [i, segment] of segments.entries()) {
    await save(`${folder}/${i + 1}.ts`, segment.bytes, 'video/mp2t');
  }
  await save(`${folder}/index.m3u8`, playlist, 'application/vnd.apple.mpegurl');

  return { segments: segments.map((segment) => segment.bytes), playlist };
}

/** Proves the segments work end to end: the app's remuxer must turn them into a playable MP4. */
async function verifyVideo(segments: Uint8Array[]) {
  const mp4 = new Blob([remuxTsToMp4(segments)], { type: 'video/mp4' });
  const element = document.createElement('video');
  element.muted = true;
  element.src = URL.createObjectURL(mp4);
  const result = await new Promise<string>((resolve, reject) => {
    element.onloadedmetadata = () => {
      resolve(
        `${element.videoWidth}x${element.videoHeight}, ${element.duration.toFixed(2)} s, MP4 ${(mp4.size / 1024).toFixed(0)} KB`,
      );
    };
    element.onerror = () =>
      reject(new Error(element.error?.message ?? 'The remuxed MP4 does not play'));
  });
  URL.revokeObjectURL(element.src);
  return result;
}

/**
 * `?only=photos` re-renders photos and the catalog but keeps the videos: re-encoding gives
 * byte-different files every time, which would only bloat the repository history.
 */
const photosOnly = new URLSearchParams(window.location.search).get('only') === 'photos';

async function generate() {
  const button = document.querySelector<HTMLButtonElement>('#generate');
  if (button) button.disabled = true;
  try {
    if (photosOnly) {
      for (const { article } of DEMO_PRODUCTS) {
        await fetch(`/__demo-assets/${article}/images/`, { method: 'DELETE' });
      }
      log('photos cleared, videos kept');
    } else {
      await fetch('/__demo-assets/', { method: 'DELETE' });
      log('public/demo cleared');
    }

    for (const product of DEMO_PRODUCTS) {
      const icon = await loadIcon(product);
      const photoBytes = await renderPhotos(product, icon);
      log(`${product.article} ${product.title}: photos ${(photoBytes / 1024).toFixed(0)} KB`);
      if (product.video && !photosOnly) {
        const { segments } = await renderVideo(product, icon, product.video);
        const size = segments.reduce((sum, segment) => sum + segment.byteLength, 0);
        log(
          `  video ${product.video}: ${segments.length} segments, ${(size / 1024).toFixed(0)} KB · check: ${await verifyVideo(segments)}`,
        );
      }
    }

    const catalog = {
      products: DEMO_PRODUCTS.map(({ article, title, brand, photoCount, hqPhotos, video }) => ({
        article,
        title,
        brand,
        photoCount,
        hqPhotos,
        hasVideo: video !== null,
        updatedAt: DEMO_DATA_UPDATED_AT,
      })),
    };
    await save('catalog.json', `${JSON.stringify(catalog, null, 2)}\n`, 'application/json');
    log('catalog.json saved · done');
    document.body.dataset.status = 'done';
  } catch (error) {
    log(`FAILED: ${error instanceof Error ? error.message : String(error)}`);
    document.body.dataset.status = 'failed';
    throw error;
  } finally {
    if (button) button.disabled = false;
  }
}

document.querySelector('#generate')?.addEventListener('click', () => void generate());
