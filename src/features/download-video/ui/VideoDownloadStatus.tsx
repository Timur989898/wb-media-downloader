import { formatBytes } from '@/shared/lib/format';
import { TaskProgress } from '@/shared/ui';

import type { VideoDownloadProgress } from '../model/download-video';

type VideoDownloadStatusProps = {
  progress: VideoDownloadProgress | null;
  onCancel: () => void;
};

const describe = (progress: VideoDownloadProgress | null) => {
  switch (progress?.phase) {
    case 'downloading':
      return {
        label: `Видео: ${formatBytes(progress.loadedBytes)}`,
        value: Math.round(progress.fraction * 100),
      };
    case 'processing':
      return { label: 'Видео: собираем MP4…', value: null };
    case 'preparing':
    case undefined:
      return { label: 'Видео: выбираем лучшее качество…', value: null };
  }
};

export function VideoDownloadStatus({ progress, onCancel }: VideoDownloadStatusProps) {
  const { label, value } = describe(progress);
  return <TaskProgress label={label} value={value} onCancel={onCancel} />;
}
