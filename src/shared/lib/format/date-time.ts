import { LOCALE } from './locale';

const dateTimeFormat = new Intl.DateTimeFormat(LOCALE, { dateStyle: 'long', timeStyle: 'short' });

/** "2 декабря 2026 г., 12:00" */
export const formatDateTime = (timestamp: number) => dateTimeFormat.format(timestamp);
