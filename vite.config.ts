/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url';
import react from '@vitejs/plugin-react';
import { msw } from 'msw/vite';
import { defineConfig } from 'vite';

import { demoAssetsWriter } from './tools/vite-plugin-demo-assets.ts';
import { wbOfflineFixtures } from './tools/vite-plugin-wb-offline.ts';

export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    // `pnpm dev:offline`: WB CDN requests are answered from recorded responses. Added only in
    // this mode, so the service worker script never ships with a production build.
    ...(mode === 'offline' ? [msw({ mode: 'worker-only' }), wbOfflineFixtures()] : []),
    // `pnpm demo:generate`: the generator page saves the demo products into public/demo.
    ...(mode === 'demo-generator' ? [demoAssetsWriter()] : []),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  optimizeDeps: {
    // Pre-bundle deps that Vite would only discover late (inside a worker / the offline mode)
    // and then re-optimize mid-session, leaving already loaded workers with stale imports.
    include: [
      'mux.js/es/mp4/transmuxer.js',
      ...(mode === 'offline' ? ['msw', 'msw/browser'] : []),
      ...(mode === 'demo-generator' ? ['react-dom/server', '@tabler/icons-react'] : []),
    ],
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
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      // Only test infrastructure is left out; app code without tests counts against the total.
      exclude: [
        'src/**/*.test.{ts,tsx}',
        'src/**/*.d.ts',
        'src/**/__fixtures__/**',
        'src/shared/lib/test/**',
      ],
      reporter: ['text-summary', 'html'],
      // A floor a few points under the current numbers: catches untested code landing unnoticed.
      thresholds: { statements: 85, branches: 75, functions: 85, lines: 85 },
    },
  },
}));
