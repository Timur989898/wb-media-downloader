import '../styles/mantine.css';
import '../styles/global.css';

import { type ReactNode, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { HomePage } from '@/pages/home';
import { ErrorBoundary } from '@/shared/ui';

import { AppErrorFallback } from './AppErrorFallback';
import { AppProviders } from './AppProviders';

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('Root element #root not found');
}

// `pnpm dev:offline`: mock the WB CDN before the first request. Dead code in production builds.
let devOverlay: ReactNode = null;
if (import.meta.env.DEV && import.meta.env.MODE === 'offline') {
  const { startOfflineMode } = await import('../offline');
  devOverlay = await startOfflineMode();
}

createRoot(rootElement).render(
  <StrictMode>
    <AppProviders>
      <ErrorBoundary fallback={() => <AppErrorFallback />}>
        <HomePage />
      </ErrorBoundary>
      {devOverlay}
    </AppProviders>
  </StrictMode>,
);
