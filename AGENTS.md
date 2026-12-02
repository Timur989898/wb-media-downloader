# AGENTS.md

Instructions for AI coding agents (and humans) on this repository: a React app that downloads
the photos (zip) and the video (mp4) of a Wildberries product card. Everything below was learned
on this project; rely on it instead of re-deriving it.

## Working agreement

- **The developer decides, the agent proposes.** Scope, UX, dependencies and architecture are
  the developer's call: bring options with trade-offs and a recommendation. Facts you can check
  yourself are not questions.
- **Done means evidence.** A passing `pnpm check`, a test, or something observed in a browser or
  on a device. Say what wasn't verified.
- **Bugs become tests.** A bug found by hand gets a regression test wherever it can be expressed
  as one.
- **The developer owns the commits.** No AI co-author trailers or "generated with" footers.

## Commands

- `pnpm check`: everything CI runs (types, ESLint, Steiger, CSS order, Prettier, tests). It must
  pass before every commit. While iterating, run `pnpm exec vitest run <path>`.
- `pnpm lint:styles --fix`: restores Mantine's CSS import order.
- `pnpm demo:generate`: regenerates `public/demo` (opens a generator page in Chrome).
- `pnpm dev:offline`: WB's CDN mocked by MSW from locally recorded responses (see README).
- CI deploys `main` to GitHub Pages once the checks pass.
- Phone over the LAN: `pnpm build && pnpm exec vite preview --host 0.0.0.0 --port 4173`. Rebuild
  after every change.
- Bundle sizes:
  `for f in dist/assets/*.js; do echo "$(gzip -9c $f | wc -c) $(basename $f)"; done`

## Architecture (Feature-Sliced Design)

- `app → pages → widgets → features → entities → shared`. Import downward only, through a
  slice's `index.ts`. Slices of one layer never import each other. Steiger enforces this.
- Logic needed by two features moves down a layer. For example, video loading lives in
  `entities/product`, and both `download-video` and `preview-video` use it.

## WB facts (don't re-research)

- Only the **static CDN** is usable: `cdn.wbbasket.ru/api/v3/upstreams` routes to basket hosts
  serving `info/ru/card.json`, `images/{c246x328|c516x688|big|hq}/{n}.webp` and
  `hls/{1440p|1080p|720p}/index.m3u8` (MPEG-TS, H.264 + AAC). CORS is open.
- The card **API** (`/__internal/…`, `card.wb.ru`) is behind an antibot: 403 from other origins.
- Not every quality or `hq` photo exists. A 404 means fall back to the next one.
- **Geo-restricted**: WB is unreachable outside Russia and from most CI and agent machines. Don't
  probe it. Work in demo mode (`/?source=demo`) or `pnpm dev:offline`.
- Static hosts answer a missing file with `index.html` and status 200. `assertNotHtmlPage` turns
  that into a 404: use it in every new media or playlist fetch.

## Conventions

- **Server state** goes through TanStack Query (`queryOptions` in a slice's `api/`), never into
  component state. Persistence is opt-in via `meta: { persist: true }`.
- External data is validated with valibot in `shared/api`.
- UI copy is in Russian. Code, comments, commits and docs are in English.
- Mantine component CSS is imported in `src/app/styles/mantine.css`, in Mantine's order.
- **Plain http on a LAN IP must work** (phone testing). App code can't use `crypto.subtle`,
  `crypto.randomUUID` or `navigator.clipboard`; use `hashString` instead.
- **Sub-path hosting**: GitHub Pages serves the app from `/wb-media-downloader/`. Build URLs
  from `import.meta.env.BASE_URL` or relative to the page, never from `/`.
- **Bundle**: the initial JS is ~131 KB gz. Load heavy or rare code lazily, and state gz sizes
  when adding a dependency.
- **Network**: JSON and playlists time out after 8 s with no retry. Blobs abort after 15 s
  without progress and are retried. Turn errors into user messages via `classifyNetworkError`.
- **Bump the cache version when stored data changes**, or users get stale data:
  - `PERSISTED_CACHE_VERSION` for persisted query data;
  - `VIDEO_FILE_FORMAT` for the bytes of an assembled MP4;
  - `DEMO_DATA_UPDATED_AT` after regenerating the demo (it versions the demo URLs).

## Video

- TS segments → mux.js in a worker → fragmented MP4 → `flattenFragmentedMp4` → regular MP4.
- **Never save a fragmented MP4.** Chrome plays it, but Safari and iOS read its duration as
  ~24 h and may not play it at all. Check video changes on Apple's stack:
  - `qlmanage -t -o <dir> file.mp4` must render a frame. A hang is a failure.
  - `avconvert --source file.mp4 --preset PresetPassthrough --output out.mov` must end with
    `error:0`.
- A/V offsets survive as edit lists. In a real WB segment the audio starts 52 ms after the
  video.

## Tests

- Vitest, jsdom by default. Use `// @vitest-environment node` for binary tests. Helpers live in
  `@/shared/lib/test`.
- For media, use real bytes: `shared/lib/hls/__fixtures__` holds a real WB segment head, and
  `fragmentedMp4Sample()` builds an fMP4 from it. Under jsdom the global `URL` isn't Node's, so
  resolve fixture paths with `node:path`.

## Checking UI changes

Check desktop and 375 px. Open products as `/?source=demo&article=<article>`:

| Article                | Covers                                                       |
| ---------------------- | ------------------------------------------------------------ |
| `900000000001`, `…006` | Full card, video 1440p                                       |
| `900000000002`         | Video only in 1080p (quality fallback)                       |
| `900000000003`, `…005` | No video; for 005 the card lists `hq` photo 2 that's missing |
| `900000000004`         | 10 photos, `hq` only for 1–6                                 |

Without WB access, the "no access" dialog appears after the 8 s probe. To see it again, clear
`sessionStorage['wb-unavailable-dismissed']`.

## Commits

Conventional Commits. The scope is the FSD layer, or `dev`, `demo` or `ci`, and the body says
why. Each commit is one logical change and passes `pnpm check`. A refactor goes before the
feature that needs it, and a dependency is added in the commit that first uses it.

## Never

- Commit `research/`, `offline-fixtures/` or `*.docx`. HAR captures can contain tokens.
- Hand-edit `public/demo`.
- Stop a dev server you didn't start. Port 5173 is usually the developer's.
