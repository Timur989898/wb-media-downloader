import * as v from 'valibot';

import { fetchJson } from './http';
import { cardInfoUrl } from './media-paths';

// Only the fields we use; everything is optional except the id, since sellers fill cards unevenly.
const CardInfoSchema = v.object({
  nm_id: v.number(),
  imt_name: v.optional(v.string()),
  selling: v.optional(v.object({ brand_name: v.optional(v.string()) })),
  media: v.optional(
    v.object({
      has_video: v.optional(v.boolean()),
      photo_count: v.optional(v.number()),
      /** 1-based indexes of photos that also exist in `hq` size. */
      best_qualities_photos: v.optional(v.array(v.number())),
    }),
  ),
  update_date: v.optional(v.string()),
});

export type CardInfo = v.InferOutput<typeof CardInfoSchema>;

export const parseCardInfo = (data: unknown): CardInfo => v.parse(CardInfoSchema, data);

/** Static product card from the CDN: open CORS, no antibot, unlike WB's card API. */
export async function fetchCardInfo(host: string, nm: number, signal?: AbortSignal) {
  return parseCardInfo(await fetchJson(cardInfoUrl(host, nm), signal));
}
