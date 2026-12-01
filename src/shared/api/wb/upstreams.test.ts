// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { mockFetch } from '@/shared/lib/test';

import upstreams from './__fixtures__/upstreams.json';
import { fetchMediaRoutes, parseMediaRoutes } from './upstreams';

describe('parseMediaRoutes', () => {
  it('reads the origin storage ranges for photos and videos', () => {
    const routes = parseMediaRoutes(upstreams);

    expect(routes.photos).toHaveLength(71);
    expect(routes.photos[0]).toEqual({ from: 0, to: 143, host: 'basket-01.wbbasket.ru' });
    expect(routes.videos).toHaveLength(12);
    expect(routes.videos.at(-1)).toEqual({
      from: 132,
      to: 143,
      host: 'videonme-basket-12.wbbasket.ru',
    });
  });

  it('fails loudly when WB changes the routing method', () => {
    const changed = structuredClone(upstreams);
    changed.origin.mediabasket_route_map[0]!.method = 'mod';

    expect(() => parseMediaRoutes(changed)).toThrow();
  });
});

describe('fetchMediaRoutes', () => {
  it('fetches the route map revalidating the browser cache', async () => {
    const fetchMock = mockFetch(() => Response.json(upstreams));

    const routes = await fetchMediaRoutes();

    expect(routes.photos.length).toBeGreaterThan(0);
    expect(fetchMock.mock.calls[0]?.[0]).toBe('https://cdn.wbbasket.ru/api/v3/upstreams');
    expect(fetchMock.mock.calls[0]?.[1]?.cache).toBe('no-cache');
  });
});
