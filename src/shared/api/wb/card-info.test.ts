// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { HttpError } from '@/shared/lib/download';
import { mockFetch } from '@/shared/lib/test';

import card from './__fixtures__/card-604174866.json';
import { fetchCardInfo, parseCardInfo } from './card-info';

describe('parseCardInfo', () => {
  it('keeps only the fields the app uses', () => {
    expect(parseCardInfo(card)).toEqual({
      nm_id: 604174866,
      imt_name: 'Джинсы бананы широкие',
      selling: { brand_name: '🄾🄱🄾' },
      media: {
        has_video: true,
        photo_count: 20,
        best_qualities_photos: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 18, 19, 20],
      },
      update_date: '2026-12-01T13:43:37.98509Z',
    });
  });

  it('accepts a sparsely filled card', () => {
    expect(parseCardInfo({ nm_id: 1 })).toEqual({ nm_id: 1 });
  });

  it('rejects data that is not a card', () => {
    expect(() => parseCardInfo({ nm_id: '1' })).toThrow();
    expect(() => parseCardInfo('<html>')).toThrow();
  });
});

describe('fetchCardInfo', () => {
  it('loads the card from the product storage host', async () => {
    const fetchMock = mockFetch(() => Response.json(card));

    await expect(fetchCardInfo('basket-30.wbbasket.ru', 604174866)).resolves.toMatchObject({
      nm_id: 604174866,
    });
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      'https://basket-30.wbbasket.ru/vol6041/part604174/604174866/info/ru/card.json',
    );
  });

  it('reports a missing card as HttpError 404', async () => {
    mockFetch(() => new Response(null, { status: 404 }));

    const error = await fetchCardInfo('basket-30.wbbasket.ru', 1).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(HttpError);
    expect(error).toMatchObject({ status: 404 });
  });
});
