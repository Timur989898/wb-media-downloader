import { describe, expect, it } from 'vitest';

import { formatBytes } from './bytes';

// Intl separates the number and unit with a non-breaking space.
const normalize = (text: string) => text.replace(/\s/g, ' ');

describe('formatBytes', () => {
  it.each([
    [0, '0 Б'],
    [512, '512 Б'],
    [1536, '1,5 кБ'],
    [12.44 * 1024 ** 2, '12,4 МБ'],
    [99.94 * 1024 ** 2, '99,9 МБ'],
    [300 * 1024 ** 2, '300 МБ'],
    [1.2 * 1024 ** 3, '1,2 ГБ'],
  ])('formats %d bytes as "%s"', (bytes, expected) => {
    expect(normalize(formatBytes(bytes))).toBe(expected);
  });
});
