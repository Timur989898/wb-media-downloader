import fsd from '@feature-sliced/steiger-plugin';
import { defineConfig } from 'steiger';

export default defineConfig([
  ...fsd.configs.recommended,
  {
    rules: {
      // Single-page app: most slices have exactly one consumer by design. They are split by
      // responsibility (and would be shared across pages in a full product), not by reuse count.
      'fsd/insignificant-slice': 'off',
    },
  },
]);
