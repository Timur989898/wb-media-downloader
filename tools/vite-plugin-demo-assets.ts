import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';

const DEMO_DIR = new URL('../public/demo/', import.meta.url);
const ALLOWED_FILES = /\.(webp|ts|m3u8|json)$/;
const MAX_FILE_BYTES = 20 * 1024 * 1024;

/**
 * Dev-only (`pnpm demo:generate`): lets the demo generator page save the files it renders into
 * public/demo. Writes only inside that folder, only media/playlist/catalog files.
 */
export function demoAssetsWriter(): Plugin {
  return {
    name: 'demo-assets-writer',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__demo-assets', (request, response) => {
        const path = decodeURIComponent((request.url ?? '').split('?')[0] ?? '').replace(
          /^\/+/,
          '',
        );

        const target = new URL(path, DEMO_DIR);

        // DELETE / clears everything; DELETE /<folder>/ clears one folder (e.g. a product's images).
        if (request.method === 'DELETE' && target.href.startsWith(DEMO_DIR.href)) {
          rmSync(target, { recursive: true, force: true });
          response.end('ok');
          return;
        }

        if (
          request.method !== 'POST' ||
          !ALLOWED_FILES.test(path) ||
          !target.href.startsWith(DEMO_DIR.href)
        ) {
          response.statusCode = 400;
          response.end();
          return;
        }

        const chunks: Buffer[] = [];
        let size = 0;
        request.on('data', (chunk: Buffer) => {
          size += chunk.length;
          if (size > MAX_FILE_BYTES) request.destroy();
          else chunks.push(chunk);
        });
        request.on('end', () => {
          mkdirSync(dirname(fileURLToPath(target)), { recursive: true });
          writeFileSync(target, Buffer.concat(chunks));
          response.end('ok');
        });
      });
    },
  };
}
