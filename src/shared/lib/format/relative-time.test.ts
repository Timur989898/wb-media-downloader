import { describe, expect, it } from 'vitest';

import { formatRelativeTime } from './relative-time';

const NOW = Date.UTC(2026, 11, 2, 12, 0, 0);
const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

describe('formatRelativeTime', () => {
  it.each([
    [10 * SECOND, 'только что'],
    [5 * MINUTE, '5 минут назад'],
    [3 * HOUR, '3 часа назад'],
    [DAY, 'вчера'],
    [2 * DAY, 'позавчера'],
    [8 * DAY, 'на прошлой неделе'],
    [65 * DAY, '2 месяца назад'],
  ])('formats a moment %d ms ago as "%s"', (ago, expected) => {
    expect(formatRelativeTime(NOW - ago, NOW)).toBe(expected);
  });
});
