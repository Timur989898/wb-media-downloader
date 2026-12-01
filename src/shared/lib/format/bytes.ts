import { LOCALE } from './locale';

const STEPS = [
  { unit: 'gigabyte', size: 1024 ** 3 },
  { unit: 'megabyte', size: 1024 ** 2 },
  { unit: 'kilobyte', size: 1024 },
] as const;

type Unit = (typeof STEPS)[number]['unit'] | 'byte';

const formatters = new Map<string, Intl.NumberFormat>();

const getFormatter = (unit: Unit, fractionDigits: number) => {
  const key = `${unit}:${fractionDigits}`;
  let formatter = formatters.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat(LOCALE, {
      style: 'unit',
      unit,
      unitDisplay: 'short',
      maximumFractionDigits: fractionDigits,
    });
    formatters.set(key, formatter);
  }
  return formatter;
};

/** Human-readable binary size: `512 Б`, `1,5 кБ`, `12,4 МБ`, `300 МБ`. */
export function formatBytes(bytes: number) {
  const step = STEPS.find(({ size }) => bytes >= size);
  if (!step) {
    return getFormatter('byte', 0).format(bytes);
  }

  const value = bytes / step.size;
  // One decimal only where it is informative: "12,4 МБ", but "300 МБ".
  return getFormatter(step.unit, value < 100 ? 1 : 0).format(value);
}
