import '@testing-library/jest-dom/vitest';
// In-memory IndexedDB for storage tests. Note: it can only clone a *native* Blob, so tests
// that store blobs run in the `node` environment (`// @vitest-environment node`), not jsdom.
import 'fake-indexeddb/auto';

import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

afterEach(() => {
  cleanup();
});

if (typeof window !== 'undefined') {
  installDomShims();
}

/** jsdom lacks a few browser APIs Mantine relies on. */
function installDomShims() {
  const originalGetComputedStyle = window.getComputedStyle.bind(window);
  window.getComputedStyle = (element) => originalGetComputedStyle(element);

  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  });

  class ResizeObserverStub implements ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  window.ResizeObserver = ResizeObserverStub;

  window.HTMLElement.prototype.scrollIntoView = () => {};
}
