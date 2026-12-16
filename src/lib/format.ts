import { SITE } from '../consts';

const dateFormat = new Intl.DateTimeFormat(SITE.lang, {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

/** "Nov 15, 2026". UTC, because YAML dates parse as UTC midnight. */
export const formatDate = (date: Date): string => dateFormat.format(date);

/** For the `datetime` attribute of <time>. */
export const isoDate = (date: Date): string => date.toISOString().slice(0, 10);
