# WB Media Downloader

Download photos (as a zip) and the video (as mp4) from a Wildberries product card.

> Work in progress. Sections on the media-fetching approach, production follow-ups and
> known limitations will be added as the implementation lands.

## Stack

React 19 · TypeScript (strict) · Vite · Mantine · TanStack Query · Feature-Sliced Design · Vitest

## Getting started

Requires Node.js 22+ and pnpm.

```bash
pnpm install
pnpm dev
```

## Running without access to WB

WB's CDN is not reachable from every region. The app can run on responses recorded from a real
session instead:

1. With access to WB, open a product page in Chrome with DevTools → Network ("Disable cache"
   on), browse the photos, play the video and export a HAR into `research/`.
2. `pnpm offline:extract` copies the CDN responses from the HAR into `offline-fixtures/`
   (gitignored).
3. `pnpm dev:offline` starts the dev server with [MSW](https://mswjs.io) answering every
   `*.wbbasket.ru` request from those files; anything not recorded gets 404, like a missing
   product. An "Офлайн-режим" badge shows which products are available.

The mock is wired only in this dev mode and never reaches a production build.

## Scripts

| Script                 | What it does                                                                   |
| ---------------------- | ------------------------------------------------------------------------------ |
| `pnpm dev`             | Start the dev server                                                           |
| `pnpm dev:offline`     | Dev server with WB's CDN mocked from recorded responses (see above)            |
| `pnpm offline:extract` | Extract CDN responses from `research/*.har` for the offline mode               |
| `pnpm build`           | Type-check and build for production                                            |
| `pnpm preview`         | Serve the production build locally                                             |
| `pnpm typecheck`       | Run the TypeScript compiler (project references)                               |
| `pnpm lint`            | ESLint with type-aware rules                                                   |
| `pnpm lint:fsd`        | [Steiger](https://github.com/feature-sliced/steiger) — FSD architecture linter |
| `pnpm lint:styles`     | Checks that per-component Mantine styles keep Mantine's cascade order          |
| `pnpm test`            | Vitest in watch mode (`pnpm test:run` for a single run)                        |
| `pnpm check`           | Everything CI runs, in one go                                                  |
