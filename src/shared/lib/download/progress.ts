export type DownloadProgress = {
  total: number;
  /** Fetched from the network or served from the cache. */
  completed: number;
  failed: number;
  loadedBytes: number;
  /**
   * Overall progress, 0..1. Every file weighs the same; a file in flight counts by its loaded
   * share when its size is known, so the bar moves smoothly within large files too.
   */
  fraction: number;
};

type ItemState = {
  status: 'pending' | 'completed' | 'failed';
  loaded: number;
  size: number | null;
};

/**
 * Aggregates per-file progress into one snapshot and throttles notifications: byte progress
 * fires on every network chunk, which with parallel downloads means hundreds of React
 * re-renders per second. Emits the first change right away and the latest state at most
 * once per `intervalMs` after that.
 */
export function createProgressTracker(
  total: number,
  onProgress: ((progress: DownloadProgress) => void) | undefined,
  intervalMs: number,
) {
  const items: ItemState[] = Array.from({ length: total }, () => ({
    status: 'pending',
    loaded: 0,
    size: null,
  }));
  let timer: ReturnType<typeof setTimeout> | undefined;
  let lastEmittedAt = -Infinity;

  const snapshot = (): DownloadProgress => {
    let completed = 0;
    let failed = 0;
    let loadedBytes = 0;
    let done = 0;
    for (const item of items) {
      loadedBytes += item.loaded;
      if (item.status === 'completed') {
        completed += 1;
        done += 1;
      } else if (item.status === 'failed') {
        failed += 1;
        done += 1;
      } else if (item.size) {
        done += Math.min(item.loaded / item.size, 1);
      }
    }
    return { total, completed, failed, loadedBytes, fraction: total === 0 ? 1 : done / total };
  };

  const emit = () => {
    timer = undefined;
    lastEmittedAt = Date.now();
    onProgress?.(snapshot());
  };

  const schedule = () => {
    if (!onProgress || timer !== undefined) return;
    const wait = lastEmittedAt + intervalMs - Date.now();
    if (wait <= 0) {
      emit();
    } else {
      timer = setTimeout(emit, wait);
    }
  };

  const update = (index: number, patch: Partial<ItemState>) => {
    const item = items[index];
    if (!item) return;
    Object.assign(item, patch);
    schedule();
  };

  const cancel = () => {
    clearTimeout(timer);
    timer = undefined;
  };

  return {
    loading: (index: number, loaded: number, size: number | null) =>
      update(index, { loaded, size }),
    completed: (index: number, size: number) =>
      update(index, { status: 'completed', loaded: size, size }),
    failed: (index: number) => update(index, { status: 'failed', loaded: 0 }),
    /** Emits the current state immediately (e.g. the final one). */
    flush: () => {
      cancel();
      if (onProgress) emit();
    },
    dispose: cancel,
  };
}
