import type { DownloadProgress } from '@/shared/lib/download';
import { formatBytes } from '@/shared/lib/format';
import { TaskProgress } from '@/shared/ui';

type PhotosDownloadStatusProps = {
  progress: DownloadProgress | null;
  onCancel: () => void;
};

export function PhotosDownloadStatus({ progress, onCancel }: PhotosDownloadStatusProps) {
  const label = progress
    ? `Фото: ${progress.completed + progress.failed} из ${progress.total} · ${formatBytes(progress.loadedBytes)}`
    : 'Фото: начинаем…';

  return (
    <TaskProgress
      label={label}
      value={progress ? Math.round(progress.fraction * 100) : null}
      onCancel={onCancel}
    />
  );
}
