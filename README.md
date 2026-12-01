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

## Scripts

| Script             | What it does                                                                   |
| ------------------ | ------------------------------------------------------------------------------ |
| `pnpm dev`         | Start the dev server                                                           |
| `pnpm build`       | Type-check and build for production                                            |
| `pnpm preview`     | Serve the production build locally                                             |
| `pnpm typecheck`   | Run the TypeScript compiler (project references)                               |
| `pnpm lint`        | ESLint with type-aware rules                                                   |
| `pnpm lint:fsd`    | [Steiger](https://github.com/feature-sliced/steiger) — FSD architecture linter |
| `pnpm lint:styles` | Checks that per-component Mantine styles keep Mantine's cascade order          |
| `pnpm test`        | Vitest in watch mode (`pnpm test:run` for a single run)                        |
| `pnpm check`       | Everything CI runs, in one go                                                  |
