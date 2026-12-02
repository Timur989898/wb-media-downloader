// @vitest-environment node
import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';

import { mockFetch } from '@/shared/lib/test';

import { ProductNotFoundError } from '../model/errors';
import { productQueryOptions } from './product-queries';

const NM = 604174866;

const upstreams = (photoRanges: { from: number; to: number; host: string }[]) => ({
  origin: {
    mediabasket_route_map: [
      {
        method: 'range',
        hosts: photoRanges.map(({ from, to, host }) => ({
          vol_range_from: from,
          vol_range_to: to,
          host,
        })),
      },
    ],
    videonme_route_map: [
      {
        method: 'range',
        hosts: [{ vol_range_from: 0, vol_range_to: 143, host: 'videonme-basket-10.wbbasket.ru' }],
      },
    ],
  },
});

const card = { nm_id: NM, imt_name: 'Джинсы', media: { has_video: false, photo_count: 2 } };

const createClient = () => new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });

describe('productQueryOptions', () => {
  it('finds the storage host through the route map and loads the card', async () => {
    const fetchMock = mockFetch((url) =>
      url.includes('/upstreams')
        ? Response.json(upstreams([{ from: 6000, to: 6100, host: 'basket-30.wbbasket.ru' }]))
        : Response.json(card),
    );

    const product = await createClient().query(productQueryOptions(NM));

    expect(product).toMatchObject({ article: NM, title: 'Джинсы', video: null });
    expect(product.photos).toHaveLength(2);
    expect(fetchMock.requestedUrls()).toEqual([
      'https://cdn.wbbasket.ru/api/v3/upstreams',
      'https://basket-30.wbbasket.ru/vol6041/part604174/604174866/info/ru/card.json',
    ]);
  });

  it('refreshes a cached route map that does not cover a new product yet', async () => {
    let mapVersion = 0;
    mockFetch((url) => {
      if (!url.includes('/upstreams')) return Response.json(card);
      mapVersion += 1;
      return Response.json(
        upstreams(
          mapVersion === 1
            ? [{ from: 0, to: 5999, host: 'basket-29.wbbasket.ru' }]
            : [{ from: 6000, to: 6100, host: 'basket-30.wbbasket.ru' }],
        ),
      );
    });

    const product = await createClient().query(productQueryOptions(NM));

    expect(mapVersion).toBe(2);
    expect(product.photos[0]?.thumbnailUrl).toContain('basket-30.wbbasket.ru');
  });

  it('reports a missing card as ProductNotFoundError without retrying', async () => {
    const fetchMock = mockFetch((url) =>
      url.includes('/upstreams')
        ? Response.json(upstreams([{ from: 0, to: 99_999, host: 'basket-30.wbbasket.ru' }]))
        : new Response(null, { status: 404 }),
    );

    const error = await createClient()
      .query(productQueryOptions(NM))
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ProductNotFoundError);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('reports a product no storage host covers as not found', async () => {
    mockFetch(() => Response.json(upstreams([{ from: 0, to: 10, host: 'basket-01.wbbasket.ru' }])));

    const error = await createClient()
      .query(productQueryOptions(NM))
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ProductNotFoundError);
  });

  it('does not retry a timeout: WB is most likely unreachable', async () => {
    const fetchMock = mockFetch(() => {
      throw new DOMException('The operation timed out.', 'TimeoutError');
    });

    const error = await createClient()
      .query(productQueryOptions(NM))
      .catch((e: unknown) => e);

    expect(error).toMatchObject({ name: 'TimeoutError' });
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('retries transient CDN failures', async () => {
    let cardAttempts = 0;
    mockFetch((url) => {
      if (url.includes('/upstreams')) {
        return Response.json(upstreams([{ from: 0, to: 99_999, host: 'basket-30.wbbasket.ru' }]));
      }
      cardAttempts += 1;
      return cardAttempts < 3 ? new Response(null, { status: 503 }) : Response.json(card);
    });

    await expect(createClient().query(productQueryOptions(NM))).resolves.toMatchObject({
      article: NM,
    });
    expect(cardAttempts).toBe(3);
  });
});
