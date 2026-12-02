import { lazy } from 'react';

const load = () => import('@/widgets/product-media-dialog');

/**
 * The dialog (with zip, HLS and selection code) isn't needed for the first screen, so it's a
 * separate chunk; it's prefetched when the browser is idle, so opening a product doesn't wait.
 */
export const ProductMediaDialog = lazy(() =>
  load().then((module) => ({ default: module.ProductMediaDialog })),
);

export function prefetchProductMediaDialog() {
  const prefetch = () => void load();
  if ('requestIdleCallback' in window) {
    window.requestIdleCallback(prefetch, { timeout: 3000 });
  } else {
    setTimeout(prefetch, 1500);
  }
}
