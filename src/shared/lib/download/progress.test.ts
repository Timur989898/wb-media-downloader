import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createProgressTracker } from './progress';

describe('createProgressTracker', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('emits the first change at once, then the latest state at most once per interval', () => {
    const onProgress = vi.fn();
    const tracker = createProgressTracker(2, onProgress, 100);

    tracker.loading(0, 10, 100);
    expect(onProgress).toHaveBeenCalledTimes(1);

    tracker.loading(0, 20, 100);
    tracker.loading(0, 30, 100);
    tracker.loading(1, 50, 100);
    expect(onProgress).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(100);
    expect(onProgress).toHaveBeenCalledTimes(2);
    expect(onProgress).toHaveBeenLastCalledWith(
      expect.objectContaining({ loadedBytes: 80, fraction: 0.4 }),
    );
  });

  it('weighs files equally and counts in-flight files by their known share', () => {
    const onProgress = vi.fn();
    const tracker = createProgressTracker(4, onProgress, 100);

    tracker.completed(0, 1000);
    tracker.failed(1);
    tracker.loading(2, 50, 100); // half done
    tracker.loading(3, 999, null); // unknown size: not counted until finished
    tracker.flush();

    expect(onProgress).toHaveBeenLastCalledWith({
      total: 4,
      completed: 1,
      failed: 1,
      loadedBytes: 2049,
      fraction: 2.5 / 4,
    });
  });

  it('caps a file at 100% when the server under-reports its size', () => {
    const onProgress = vi.fn();
    const tracker = createProgressTracker(1, onProgress, 100);

    tracker.loading(0, 150, 100);

    expect(onProgress).toHaveBeenLastCalledWith(expect.objectContaining({ fraction: 1 }));
  });

  it('flush emits immediately and cancels the pending emission', () => {
    const onProgress = vi.fn();
    const tracker = createProgressTracker(1, onProgress, 100);
    tracker.loading(0, 1, 10);
    tracker.loading(0, 2, 10);

    tracker.flush();
    vi.advanceTimersByTime(1000);

    expect(onProgress).toHaveBeenCalledTimes(2);
  });

  it('stays silent after dispose', () => {
    const onProgress = vi.fn();
    const tracker = createProgressTracker(1, onProgress, 100);
    tracker.loading(0, 1, 10);
    tracker.loading(0, 2, 10);

    tracker.dispose();
    vi.advanceTimersByTime(1000);

    expect(onProgress).toHaveBeenCalledTimes(1);
  });
});
