# AGENTS.md

Instructions for AI coding agents (and humans) working on this repository: a React app that
downloads the photos (zip) and the video (mp4) of a Wildberries product card. Everything here was
learned on this project; follow it rather than re-deriving it.

## Working agreement

- **The developer decides; the agent proposes.** Scope, UX, dependencies, architecture changes
  and anything user-visible are the developer's call. Bring options with trade-offs and one
  recommendation, then implement what was agreed. Facts you can check yourself (code, docs,
  measurements) are not questions.
- **Small verified steps.** One logical change → `pnpm check` → check it in a browser if it
  touches the UI → read your own diff → commit.
- **Evidence, not claims.** "Done" means a passing check, a test, or something observed in a
  browser or on a device. Say what was not verified (e.g. "not checked on a real iPhone").
- **Bugs become tests.** A bug found by hand gets a regression test wherever it can be expressed
  as one.
- **The developer owns the commits.** They are authored by the developer who reviewed them: no
  AI co-author trailers or "generated with" footers.

## Commands

| Command                       | Use                                                                    |
| ----------------------------- | ---------------------------------------------------------------------- |
| `pnpm dev`                    | Dev server on :5173                                                    |
| `pnpm check`                  | Everything CI runs: types, ESLint, Steiger, CSS order, Prettier, tests |
| `pnpm exec vitest run <path>` | Tests for the part you are changing, while iterating                   |
| `pnpm lint:styles --fix`      | Restore Mantine's CSS import order                                     |
| `pnpm build`                  | Type-check and production build                                        |
| `pnpm demo:generate`          | Regenerate the demo media in `public/demo` (opens a page in Chrome)    |
| `pnpm dev:offline`            | WB's CDN mocked by MSW from locally recorded responses (see README)    |

`pnpm check` must pass before every commit.

To open the app on a phone, serve the build on the LAN. Rebuild after every change, since it
serves `dist/`:

```bash
pnpm build && pnpm exec vite preview --host 0.0.0.0 --port 4173   # http://<LAN IP>:4173
```

Bundle sizes after a build:

```bash
for f in dist/assets/*.js; do printf "%-45s %7s B gz\n" "$(basename $f)" "$(gzip -9c "$f" | wc -c)"; done
```

## Architecture: Feature-Sliced Design

- Layers, top to bottom: `app → pages → widgets → features → entities → shared`. Import only
  downward and only through a slice's public `index.ts`. Slices of one layer never import each
  other (feature ↔ feature, entity ↔ entity). `pnpm lint:fsd` (Steiger) enforces it.
- Logic needed by two features moves down a layer. Example: video loading lives in
  `entities/product` and is used by both `features/download-video` and `features/preview-video`.
- Relative imports inside a slice, the `@/…` alias across slices.

| Where                              | What                                                                            |
| ---------------------------------- | ------------------------------------------------------------------------------- |
| `shared/api/wb`, `shared/api/demo` | Data sources: WB's CDN adapter and the bundled demo catalog                     |
| `shared/lib/download`              | `fetchWithTimeout`, `fetchBlob` (progress, stall timeout), error classification |
| `shared/lib/hls`                   | Playlist parsing, MPEG-TS → MP4 remux in a worker, MP4 flattening               |
| `shared/lib/media-cache`           | LRU blob cache in IndexedDB (photos, assembled videos)                          |
| `app/server-state`                 | QueryClient and its persistence to IndexedDB                                    |
| `entities/product`                 | Product model, queries, video loading and its progress UI                       |
| `widgets/product-media-dialog`     | The product dialog: photos, video, downloads                                    |

## WB facts (don't re-research)

- Only WB's **static CDN** is usable: `cdn.wbbasket.ru/api/v3/upstreams` (host routing),
  `…/info/ru/card.json`, `…/images/{c246x328|c516x688|big|hq}/{n}.webp`,
  `…/hls/{1440p|1080p|720p}/index.m3u8`. It sends `access-control-allow-origin: *`.
- The card **API** (`/__internal/…`, `card.wb.ru`) is behind an antibot and answers 403 to other
  origins. Don't build on it.
- Video is HLS VOD with MPEG-TS segments (H.264 + AAC). Not every quality exists: a 404 means
  "try the next one".
- **WB is geo-restricted**: unreachable outside Russia and from most CI and agent machines. Don't
  probe it from a terminal. Work in demo mode (`/?source=demo`, data committed in `public/demo`)
  or `pnpm dev:offline` (fixtures recorded locally, gitignored).
- Static hosts answer a missing file with `index.html` and status 200 (SPA fallback).
  `assertNotHtmlPage` turns that into a 404: use it in every new media or playlist fetch.

## Conventions

- **TypeScript** is strict, with `exactOptionalPropertyTypes` and `noUncheckedIndexedAccess`.
  Fix the types; don't cast them away.
- **Server state** goes through TanStack Query (`queryOptions` factories in a slice's `api/`).
  Never copy it into component state. Queries opt into persistence with `meta: { persist: true }`.
- **External data** is validated with valibot at the boundary (`shared/api`).
- **Language**: UI copy in Russian; code, comments, commits and docs in English. Comments explain
  why, not what.
- **Mantine**: per-component CSS is imported in `src/app/styles/mantine.css` in Mantine's
  order, checked by `pnpm lint:styles`. Custom styles go in CSS modules.
- **Insecure contexts**: the app must work over plain http on a LAN IP (phone testing). App code
  can't use `crypto.subtle`, `crypto.randomUUID` or `navigator.clipboard`; use `hashString`
  from `shared/lib/hash` instead.
- **Bundle**: the initial JS is ~131 KB gz. Anything heavy or rarely needed loads lazily: the
  product dialog, the WB-unavailable dialog, the MP4 flattener, the remux worker. Measure gz
  sizes when adding a dependency or a large module, and state them.
- **Network**: JSON and playlists time out after 8 s and aren't retried on timeout. Blobs abort
  after 15 s without progress and are retried. User-facing messages come from
  `classifyNetworkError`.
- **Versioned caches**: bump the version when what's stored changes, or users get stale data:
  - `PERSISTED_CACHE_VERSION` (`app/server-state/persistence.ts`): the shape of persisted
    query data.
  - `VIDEO_FILE_FORMAT` (`entities/product/model/video.ts`): the bytes of an assembled MP4.
  - Media cache keys include the source and the product version. Demo URLs carry `?v=`, so bump
    `DEMO_DATA_UPDATED_AT` (`tools/demo-generator/products.ts`) whenever you regenerate.

## Video: what isn't obvious

- The pipeline: TS segments → mux.js in a Web Worker → fragmented MP4 →
  `flattenFragmentedMp4` → a regular MP4 (`ftyp`, `moov`, `mdat`).
- Never output a fragmented MP4 as a file. Its header leaves the duration "unknown". Chrome
  copes, but AVFoundation (Safari, iOS, QuickTime) shows a ~24 h timeline and may not play it.
  Because Chrome hides the problem, check video changes on Apple's stack too. On macOS:
  - `qlmanage -t -s 360 -o <dir> file.mp4` must produce a frame. It hangs on a fragmented file:
    that counts as a failure.
  - `avconvert --source file.mp4 --preset PresetPassthrough --output out.mov` must end with
    `error:0`.
- Keep A/V sync: fragment decode times become edit lists. In a real WB segment the audio starts
  52 ms after the video.

## Tests

- Vitest + Testing Library, jsdom by default. Use `// @vitest-environment node` for binary or
  Node-heavy tests.
- Helpers live in `@/shared/lib/test`: `mockFetch`, `streamedResponse`, `renderWithProviders`,
  `fragmentedMp4Sample`, `mp4BoxTypes`. They are type-checked by `tsconfig.test.json` and kept
  out of the app.
- For media, use real bytes rather than fake ones: `src/shared/lib/hls/__fixtures__` holds the
  head of a real WB segment. Under jsdom the global `URL` isn't Node's, so resolve fixture paths
  with `node:path`.
- Test through what the user sees: roles and Russian labels, not implementation details.

## Checking UI changes

Check desktop and a 375 px wide viewport. Demo products cover the edge cases:

| Article        | Covers                                                |
| -------------- | ----------------------------------------------------- |
| `900000000001` | 8 photos, video 1440p                                 |
| `900000000002` | video only in 1080p: quality fallback                 |
| `900000000003` | no video                                              |
| `900000000004` | 10 photos, `hq` only for 1–6: `big` for the rest      |
| `900000000005` | card lists `hq` for photo 2, file missing: falls back |
| `900000000006` | 7 photos, video 1440p                                 |

Open them as `/?source=demo&article=<article>`. Without access to WB, the "no access" dialog
appears after the 8 s probe. To see it again, clear `sessionStorage['wb-unavailable-dismissed']`.

## Commits

- Conventional Commits in English. The scope is the FSD layer (`shared`, `entities`, `features`,
  `widgets`, `pages`, `app`) or `dev`, `demo`, `ci`. The body says why.
- One logical change per commit, and every commit passes `pnpm check`. Refactors go in a separate
  commit before the feature that needs them. A dependency is added in the first commit that uses
  it.

## Never

- Commit `research/`, `offline-fixtures/` or `*.docx`. They are gitignored because HAR captures
  can contain tokens. Don't paste their contents anywhere either.
- Hand-edit `public/demo`. Regenerate it with `pnpm demo:generate`.
- Stop a dev server you didn't start. Port 5173 usually belongs to the developer.
