import { createReadStream, existsSync, statSync } from 'node:fs';
import type { Plugin } from 'vite';

const FIXTURES_DIR = new URL('../offline-fixtures/', import.meta.url);
export const OFFLINE_FIXTURES_PATH = '/__wb-offline/';

/**
 * Dev-only: serves WB CDN responses extracted from HAR files (`pnpm offline:extract`) for the
 * MSW handlers of `pnpm dev:offline`.
 */
export function wbOfflineFixtures(): Plugin {
  return {
    name: 'wb-offline-fixtures',
    apply: 'serve',
    configureServer(server) {
      if (!existsSync(new URL('manifest.json', FIXTURES_DIR))) {
        server.config.logger.warn(
          '[wb-offline] No fixtures found: put a HAR into research/ and run `pnpm offline:extract`.',
        );
      }

      server.middlewares.use(OFFLINE_FIXTURES_PATH, (request, response) => {
        const path = decodeURIComponent((request.url ?? '').split('?')[0] ?? '').replace(
          /^\/+/,
          '',
        );
        const file = new URL(path, FIXTURES_DIR);

        if (
          !file.href.startsWith(FIXTURES_DIR.href) ||
          !existsSync(file) ||
          !statSync(file).isFile()
        ) {
          response.statusCode = 404;
          response.end();
          return;
        }
        if (path.endsWith('.json')) response.setHeader('content-type', 'application/json');
        createReadStream(file).pipe(response);
      });
    },
  };
}
