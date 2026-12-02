/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url';
import react from '@vitejs/plugin-react';
import { msw } from 'msw/vite';
import { defineConfig } from 'vite';

import { wbOfflineFixtures } from './tools/vite-plugin-wb-offline.ts';

export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    // `pnpm dev:offline`: WB CDN requests are answered from recorded responses. Added only in
    // this mode, so the service worker script never ships with a production build.
    ...(mode === 'offline' ? [msw({ mode: 'worker-only' }), wbOfflineFixtures()] : []),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  optimizeDeps: {
    // Pre-bundle deps that Vite would only discover late (inside a worker / the offline mode)
    // and then re-optimize mid-session, leaving already loaded workers with stale imports.
    include: ['mux.js/es/mp4/transmuxer.js', ...(mode === 'offline' ? ['msw', 'msw/browser'] : [])],
  },
  build: {
    target: 'es2022',
  },
  test: {
    environment: 'jsdom',
    globals: false,
    setupFiles: ['./vitest.setup.ts'],
    restoreMocks: true,
    unstubGlobals: true,
  },
}));
