import type { DataSource } from '@/shared/api';

export type HistoryEntry = {
  /** Product article (WB `nm` id), unique per entry. */
  nm: number;
  /** Demo products are listed too, marked, and open in the demo mode. */
  source: DataSource;
  title: string | null;
  brand: string | null;
  photoCount: number;
  hasVideo: boolean;
  firstViewedAt: number;
  lastViewedAt: number;
};

/**
 * Product snapshot saved on each view. Media URLs are intentionally not stored: CDN hosts
 * are rebalanced over time, so URLs are rebuilt from `nm` when needed.
 */
export type HistoryRecord = Omit<HistoryEntry, 'firstViewedAt' | 'lastViewedAt'>;
