import * as v from 'valibot';

import { UPSTREAMS_URL } from './config';
import { fetchJson } from './http';
import type { HostRange } from './media-paths';

const RangeRouteMapSchema = v.pipe(
  v.array(
    v.object({
      method: v.literal('range'),
      hosts: v.array(
        v.object({ vol_range_from: v.number(), vol_range_to: v.number(), host: v.string() }),
      ),
    }),
  ),
  v.transform((routes): HostRange[] =>
    routes.flatMap(({ hosts }) =>
      hosts.map(({ vol_range_from, vol_range_to, host }) => ({
        from: vol_range_from,
        to: vol_range_to,
        host,
      })),
    ),
  ),
);

// `origin` lists the storage hosts by article ranges; WB's site loads media from them. The
// `recommend` group points to regional edge CDNs with an undocumented "mod" routing method.
const UpstreamsSchema = v.object({
  origin: v.object({
    mediabasket_route_map: RangeRouteMapSchema,
    videonme_route_map: RangeRouteMapSchema,
  }),
});

export type MediaRoutes = {
  photos: HostRange[];
  videos: HostRange[];
};

export function parseMediaRoutes(data: unknown): MediaRoutes {
  const { origin } = v.parse(UpstreamsSchema, data);
  return { photos: origin.mediabasket_route_map, videos: origin.videonme_route_map };
}

export async function fetchMediaRoutes(signal?: AbortSignal) {
  return parseMediaRoutes(await fetchJson(UPSTREAMS_URL, signal));
}
