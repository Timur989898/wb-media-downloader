import { Badge } from '@mantine/core';
import { http, HttpResponse } from 'msw';
import { setupWorker } from 'msw/browser';

type Manifest = Record<string, { file: string; contentType: string }>;

// Served by tools/vite-plugin-wb-offline.ts.
const FIXTURES_PATH = '/__wb-offline/';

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

      const file = await fetch(FIXTURES_PATH + entry.file);
      return new HttpResponse(await file.arrayBuffer(), {
        headers: { 'content-type': entry.contentType, 'access-control-allow-origin': '*' },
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
