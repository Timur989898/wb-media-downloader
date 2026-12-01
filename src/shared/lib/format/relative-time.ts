import { LOCALE } from './locale';

const relativeTimeFormat = new Intl.RelativeTimeFormat(LOCALE, { numeric: 'auto' });

// Each unit is used while the value stays below `limit` of that unit.
const UNITS: { unit: Intl.RelativeTimeFormatUnit; limit: number }[] = [
  { unit: 'second', limit: 60 },
  { unit: 'minute', limit: 60 },
  { unit: 'hour', limit: 24 },
  { unit: 'day', limit: 7 },
  { unit: 'week', limit: 4.345 },
  { unit: 'month', limit: 12 },
];

const JUST_NOW_SECONDS = 45;

/** "только что", "5 минут назад", "вчера", "на прошлой неделе", ... */
export function formatRelativeTime(timestamp: number, now = Date.now()) {
  let value = (timestamp - now) / 1000;
  if (Math.abs(value) < JUST_NOW_SECONDS) {
    return 'только что';
  }

  for (const { unit, limit } of UNITS) {
    if (Math.abs(value) < limit) {
      return relativeTimeFormat.format(Math.round(value), unit);
    }
    value /= limit;
  }
  return relativeTimeFormat.format(Math.round(value), 'year');
}
