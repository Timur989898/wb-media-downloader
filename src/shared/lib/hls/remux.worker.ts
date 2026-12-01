import { remuxTsToMp4 } from './remux-ts';

export type RemuxRequest = { segments: ArrayBuffer[] };
export type RemuxResponse = { ok: true; mp4: ArrayBuffer } | { ok: false; error: string };

self.onmessage = ({ data }: MessageEvent<RemuxRequest>) => {
  try {
    const { buffer } = remuxTsToMp4(data.segments.map((segment) => new Uint8Array(segment)));
    self.postMessage({ ok: true, mp4: buffer } satisfies RemuxResponse, { transfer: [buffer] });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    self.postMessage({ ok: false, error: message } satisfies RemuxResponse);
  }
};
