import { useEffect, useState } from 'react';
import { ThemeIcon, UnstyledButton } from '@mantine/core';
import { IconPlayerPlayFilled } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';

import { type Product, videoInfoQueryOptions, VideoLoadStatus } from '@/entities/product';
import { formatDuration } from '@/shared/lib/format';

import { useVideoPreview } from '../model/use-video-preview';
import classes from './VideoPreview.module.css';

/**
 * The user pressed play, but loading happened in between, so browsers (iOS Safari for sure)
 * may refuse to start with sound. Then start muted: the controls can unmute it.
 */
async function startPlayback(video: HTMLVideoElement) {
  try {
    await video.play();
  } catch {
    video.muted = true;
    await video.play().catch(() => {
      // Still refused: the controls are there to start it by hand.
    });
  }
}

type VideoPreviewProps = {
  product: Product;
};

/**
 * The product video as a poster with its length and quality; plays inline on demand. Nothing
 * heavy is loaded until the user asks: the length comes from the playlist alone.
 */
export function VideoPreview({ product }: VideoPreviewProps) {
  const info = useQuery(videoInfoQueryOptions(product));
  const preview = useVideoPreview();
  const [videoUrl, setVideoUrl] = useState<string | null>(null);

  // Created on success rather than in an effect, revoked when replaced or unmounted.
  useEffect(
    () => () => {
      if (videoUrl) URL.revokeObjectURL(videoUrl);
    },
    [videoUrl],
  );

  const poster = product.photos[0]?.thumbnailUrl;
  const details = info.data
    ? `${formatDuration(info.data.duration)} · ${info.data.quality}`
    : info.isError
      ? 'Видео недоступно'
      : null;

  if (videoUrl) {
    return (
      <div className={classes.frame}>
        <video
          className={classes.video}
          src={videoUrl}
          poster={poster}
          controls
          playsInline
          onLoadedData={(event) => void startPlayback(event.currentTarget)}
        />
      </div>
    );
  }

  return (
    <div className={classes.frame}>
      {poster && <img className={classes.poster} src={poster} alt="" />}
      {preview.isPending ? (
        <div className={classes.progress}>
          <VideoLoadStatus progress={preview.progress} onCancel={preview.cancel} />
        </div>
      ) : (
        <UnstyledButton
          className={classes.play}
          disabled={info.isError}
          aria-label={details ? `Смотреть видео, ${details}` : 'Смотреть видео'}
          onClick={() => {
            preview.mutate(
              { product },
              { onSuccess: ({ file }) => setVideoUrl(URL.createObjectURL(file)) },
            );
          }}
        >
          <ThemeIcon size={64} radius="xl" aria-hidden>
            <IconPlayerPlayFilled size={28} />
          </ThemeIcon>
          {details && <span className={classes.caption}>{details}</span>}
        </UnstyledButton>
      )}
    </div>
  );
}
