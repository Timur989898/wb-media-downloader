import { Badge } from '@mantine/core';
import { delay, http, HttpResponse } from 'msw';
import { setupWorker } from 'msw/browser';

type Manifest = Record<string, { file: string; contentType: string }>;

// Served by tools/vite-plugin-wb-offline.ts.
const FIXTURES_PATH = '/__wb-offline/';

// A simulated connection, so loading states and progress bars behave as they would online
// instead of finishing instantly from local files.
const LATENCY_MS = 150;
const BYTES_PER_SECOND = 1.5 * 1024 * 1024;
const CHUNK_BYTES = 64 * 1024;

/** Streams the body at BYTES_PER_SECOND; pull-based, so a cancelled download stops it. */
const pacedBody = (bytes: Uint8Array) => {
  let offset = 0;
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (offset >= bytes.byteLength) {
        controller.close();
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, (CHUNK_BYTES / BYTES_PER_SECOND) * 1000));
      controller.enqueue(bytes.slice(offset, offset + CHUNK_BYTES));
      offset += CHUNK_BYTES;
    },
  });
};

/**
 * Dev-only (`pnpm dev:offline`): answers every WB CDN request from responses recorded in a HAR,
 * so the app works without access to WB. Unrecorded URLs get 404, like a missing product.
 * Returns a badge that reminds which products are available.
 */
export async function startOfflineMode() {
  const response = await fetch(`${FIXTURES_PATH}manifest.json`);
  const manifest = response.ok ? ((await response.json()) as Manifest) : {};

  const worker = setupWorker(
    http.get(/^https:\/\/[^/]+\.wbbasket\.ru\//, async ({ request }) => {
      const url = new URL(request.url);
      const entry = manifest[url.host + url.pathname];
      if (!entry) {
        return new HttpResponse(null, { status: 404 });
      }

      const [file] = await Promise.all([fetch(FIXTURES_PATH + entry.file), delay(LATENCY_MS)]);
      const bytes = new Uint8Array(await file.arrayBuffer());
      return new HttpResponse(pacedBody(bytes), {
        headers: {
          'content-type': entry.contentType,
          'content-length': String(bytes.byteLength),
          'access-control-allow-origin': '*',
        },
      });
    }),
  );
  await worker.start({ onUnhandledFrame: 'bypass', quiet: true });

  const articles = Object.keys(manifest).flatMap(
    (key) => /\/(\d+)\/info\/ru\/card\.json$/.exec(key)?.[1] ?? [],
  );
  // eslint-disable-next-line no-console -- dev-only hint for the offline mode
  console.info(`[offline] WB CDN is mocked. Recorded products: ${articles.join(', ') || 'none'}`);

  return (
    <Badge
      color="orange"
      variant="filled"
      size="lg"
      pos="fixed"
      right={16}
      bottom={16}
      style={{ zIndex: 1000 }}
      title={`Записанные товары: ${articles.join(', ') || 'нет'}`}
    >
      Офлайн-режим
    </Badge>
  );
}
