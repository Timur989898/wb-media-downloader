import { formatBytes } from '@/shared/lib/format';
import { TaskProgress } from '@/shared/ui';

import type { VideoLoadProgress } from '../model/video';

type VideoLoadStatusProps = {
  progress: VideoLoadProgress | null;
  onCancel: () => void;
};

const describe = (progress: VideoLoadProgress | null) => {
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

/** Progress of loading the product video: quality lookup, bytes, MP4 assembly. */
export function VideoLoadStatus({ progress, onCancel }: VideoLoadStatusProps) {
  const { label, value } = describe(progress);
  return <TaskProgress label={label} value={value} onCancel={onCancel} />;
}
