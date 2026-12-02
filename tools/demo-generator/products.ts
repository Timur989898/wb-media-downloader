import {
  type Icon,
  IconBackpack,
  IconHanger,
  IconHanger2,
  IconJacket,
  IconMug,
  IconShoe,
} from '@tabler/icons-react';

export type DemoProductDefinition = {
  article: number;
  title: string;
  brand: string;
  icon: Icon;
  /** Base hue of the illustrations. */
  hue: number;
  photoCount: number;
  /** Listed as having an `hq` size in the catalog. */
  hqPhotos: number[];
  /** Listed as hq, but the hq file is not generated: the app must fall back to `big`. */
  missingHqFiles?: number[];
  /** Video quality folder that exists; the app tries 1440p first and falls back. */
  video: '1440p' | '1080p' | null;
};

/** Bump when regenerating: it versions media URLs and cache keys, so nobody keeps old files. */
export const DEMO_DATA_UPDATED_AT = '2026-12-02T12:00:00Z';

const range = (count: number) => Array.from({ length: count }, (_, index) => index + 1);

// Fictional brands; articles far beyond WB's range so they never collide with real products.
export const DEMO_PRODUCTS: DemoProductDefinition[] = [
  {
    article: 900000000001,
    title: 'Кроссовки беговые лёгкие',
    brand: 'Polar Step',
    icon: IconShoe,
    hue: 262,
    photoCount: 8,
    hqPhotos: range(8),
    video: '1440p',
  },
  {
    article: 900000000002,
    title: 'Худи оверсайз с капюшоном',
    brand: 'Urban Fox',
    icon: IconJacket,
    hue: 18,
    photoCount: 6,
    hqPhotos: range(6),
    // Only 1080p exists: exercises the quality fallback.
    video: '1080p',
  },
  {
    article: 900000000003,
    title: 'Рюкзак городской 20 л',
    brand: 'Trail Kit',
    icon: IconBackpack,
    hue: 150,
    photoCount: 5,
    hqPhotos: range(5),
    video: null,
  },
  {
    article: 900000000004,
    title: 'Джинсы прямые классические',
    brand: 'Denim Lab',
    icon: IconHanger2,
    hue: 214,
    photoCount: 10,
    // Photos 7–10 have no hq size, like many WB cards.
    hqPhotos: range(6),
    video: '1440p',
  },
  {
    article: 900000000005,
    title: 'Кружка керамическая 350 мл',
    brand: 'Гончарная мастерская',
    icon: IconMug,
    hue: 34,
    photoCount: 4,
    hqPhotos: range(4),
    missingHqFiles: [2],
    video: null,
  },
  {
    article: 900000000006,
    title: 'Платье миди летнее',
    brand: 'Sunny Day',
    icon: IconHanger,
    hue: 330,
    photoCount: 7,
    hqPhotos: range(7),
    video: '1440p',
  },
];
