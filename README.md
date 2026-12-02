# WB Media Downloader

Downloads the photos (as a zip) and the video (as an MP4) of a Wildberries product card. Enter an
article number, a product link, or the text WB's "Share" button copies.

<table>
  <tr>
    <td valign="top" width="34%">
      <img src="docs/demo.gif" alt="Demo on an iPhone: link shared from the WB app, pasted, video previewed, photos and video downloaded, product reopened from the history">
    </td>
    <td valign="top">
      <img src="docs/preview.png" alt="Home page on a desktop with the viewing history">
    </td>
  </tr>
  <tr>
    <td><sub>On an iPhone, 37 s, slightly sped up: share link from the WB app → paste → watch the
    video → download photos and video → reopen from the history.</sub></td>
    <td><sub>On a desktop: the viewing history with thumbnails and the local cache.</sub></td>
  </tr>
</table>

The app is complete. Everything in the brief works end to end, failures are handled (timeouts,
retries, partial archives, cancellation), and the layout works on phones. WB is only reachable
from Russia; everyone else gets a demo mode.

## Try it

Online: **[timur989898.github.io/wb-media-downloader](https://timur989898.github.io/wb-media-downloader/)**
works with real WB data from Russia. The
**[demo mode](https://timur989898.github.io/wb-media-downloader/?source=demo)** works from anywhere.

Locally, with Node.js 22+ and pnpm:

```bash
pnpm install
pnpm dev   # http://localhost:5173
```

No access to WB (outside Russia, or behind a VPN)? Open `http://localhost:5173/?source=demo`: six
demo products that go through the same code paths as real ones.

## Scope

The brief asked for an article input and a "Download photos" button that opens a dialog with all
photos of the card. Every photo is selectable (all selected by default); one button downloads the
selected photos as a zip, another downloads the video in high quality as MP4. Required: React,
strict TypeScript, FSD, a server-state library, a UI kit, and a README on the media approach,
production follow-ups and limitations.

Beyond the brief:

- Input accepts an article, a product link or WB's "Share" text.
- Video preview in the dialog: length and quality read from the playlist, plays inline.
- Progress and cancel for both downloads. If some photos fail, the archive keeps the rest and says
  which are missing.
- The best quality available, with fallbacks: `hq` → `big` for photos, 1440p → 1080p → 720p for
  video.
- Shift-click selects a range of photos.
- Viewing history: the last 50 products, with thumbnails.
- A two-level local cache with a size limit and a "clear" button.
- Cards stay fresh: they show from the cache and refresh in the background. A manual refresh is
  available, and a notice appears when the seller changed the card.
- A WB availability check that explains the problem and offers the demo mode.
- Phone layout with a full-screen dialog, checked on a real device.
- The open product is in the URL (`?article=…`), so the link can be shared.
- CI runs type checks, linters (including the FSD linter), tests and the build.

## How media is fetched, and why

The brief points to the card API (`/__internal/card/cards/v4/detail`). Another site can't use it.
It sits behind WB's antibot: the first response is 498, then a JS challenge sets a token cookie.
From any other origin it answers 403. So the app uses only WB's static CDN, which needs no token
and allows cross-origin requests:

1. `cdn.wbbasket.ru/api/v3/upstreams` maps ranges of "volumes" to storage hosts. When an article
   falls outside the cached map (a new product), the map is refreshed once.
2. `…/vol{nm/1e5}/part{nm/1e3}/{nm}/info/ru/card.json` holds the title, the brand, the photo count,
   which photos exist in `hq`, whether there's a video, and the update time.
3. Photos: `…/images/{c246x328|c516x688|big|hq}/{n}.webp`. Thumbnails use the small size; downloads
   use the largest one that exists.
4. Video: `…/hls/{1440p|1080p|720p}/index.m3u8` lists MPEG-TS segments (H.264 + AAC). They are
   assembled into an MP4 in the browser.

There is no backend: the browser talks to WB's CDN directly.

## Photo and video: what turned out to be tricky

- **A replaced photo keeps its URL.** WB's own version parameter (`picsUpdate`) exists only in the
  antibot API. URLs and cache keys are versioned by the card's update time instead.
- **Not every size or quality exists.** `hq` is listed for only some photos and is sometimes
  missing anyway; a 404 falls back to `big`. Video qualities are tried from 1440p down.
- **Photos and video fail differently.** A photo that can't be downloaded is left out of the
  archive and reported. A missing video segment stops the download, because a video with a gap is
  useless. Downloads run in parallel (6 photos, 4 segments at a time), retry, and abort after 15 s
  without progress.
- **Remuxing, not re-encoding.** mux.js repackages MPEG-TS into MP4 without touching the streams,
  so quality is untouched. It runs in a Web Worker so the page stays responsive, and adds 21 KB gz.
  ffmpeg.wasm would do the same at ~30 MB.
- **Safari showed a 24-hour video.** mux.js produces a fragmented MP4, made for streaming, whose
  header leaves the duration "unknown" (0xFFFFFFFF). Chrome works the duration out from the
  fragments. Safari, iOS and QuickTime trust the header: they showed 24:51:18 (0xFFFFFFFF ticks at
  48 kHz), and the video didn't play on an iPhone.
  - The fix: the app rewrites the file as a regular MP4, with one `moov` holding complete sample
    tables and one `mdat`.
  - Timing offsets between tracks become edit lists. In a real WB segment the audio starts 52 ms
    after the video, so without them the sound would run ahead of the picture.
  - Tests run on real WB bytes, and the output was checked with macOS's own media tools.
- **Missing files answered with HTML.** Static hosts answer a request for a missing file with
  `index.html` and status 200. Testing the demo by hand turned up an HTML page saved in the zip as
  a "photo". Media and playlist responses that are HTML now count as 404.
- **Plain http on a LAN.** A page opened on a phone via `http://192.168.…` isn't a secure context,
  so `crypto.subtle` is missing. Cache keys use a small non-cryptographic hash instead.

## Access to WB from outside Russia

WB's CDN doesn't answer outside Russia: requests hang until they time out. Servers abroad can't
reach it either, so a proxy hosted outside Russia doesn't help. What the app does:

- **Tells the user.** A background check of the CDN times out after 8 s and opens a dialog: no
  access to WB, turn off the VPN or open the demo mode. A product that fails to load shows the same
  explanation instead of a generic error.
- **Demo mode** (`?source=demo`), described below.
- **Offline development.** `pnpm offline:extract` pulls the CDN responses out of a HAR recorded in
  DevTools during a real session, and `pnpm dev:offline` serves them through
  [MSW](https://mswjs.io) in place of WB. This is dev-only and never reaches the production build.
  Recordings are gitignored, since HARs can contain tokens.

## Demo mode

Six products ship with the app in `public/demo` (5.5 MB), laid out exactly like WB's CDN:
`card.json`, four photo sizes, HLS playlists with MPEG-TS segments. Only the base URL differs, so
the demo runs through the same code as real products: parsing, quality fallbacks, remuxing,
caching. In the history, demo products carry a mark and open in demo mode.

The media is generated, not taken from WB. `pnpm demo:generate` opens a page in Chrome that:

- draws the photos on a canvas and exports them as WebP;
- encodes the video with WebCodecs (H.264 + AAC);
- packs it into MPEG-TS with a small muxer written for this project.

A dev-only Vite plugin writes the files to `public/demo`. Details that mattered:

- WebCodecs doesn't emit access unit delimiters, and mux.js splits the stream into frames by them.
  Without them it produced no video at all.
- The products cover edge cases on purpose: a video only in 1080p, products without video, an `hq`
  photo listed in the card but missing.

## Local caching

Two levels, both in IndexedDB:

- **Server state.** TanStack Query's cache, including the CDN route map and product cards, is kept
  for 24 hours.
  - A product opened before shows instantly and refreshes in the background.
  - When the seller changed the card, a notice says so. The photo selection is kept, and new photos
    are added to it.
- **Files.** Downloaded photos and assembled videos go into an LRU cache limited to 300 MB. Its
  size and a "clear" button are shown under the history.
  - Downloading again is instant and needs no network.
  - After watching the video preview, "Download video" saves the file at once.
  - Selecting more photos fetches only the new ones.
  - Keys include the product's media version, and for video a hash of the playlist, so a replaced
    photo or a re-uploaded video is never served from the cache.

## Stack and why

| Choice                                                                                            | Why                                                                                                                                                                                                          |
| ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| React 19, TypeScript 6 (strict, plus `exactOptionalPropertyTypes` and `noUncheckedIndexedAccess`) | Required by the brief. TypeScript 6 rather than 7, because typescript-eslint doesn't support 7 yet                                                                                                           |
| Vite 8                                                                                            | Fast dev server, Web Workers out of the box, separate modes for the offline mock and the demo generator                                                                                                      |
| Mantine 9                                                                                         | The smallest of the allowed UI kits in a size comparison made before starting: ~45 KB gz on top of React, against ~70 (MUI), ~88 (Chakra) and ~106 (Ant Design). Component styles are imported one at a time |
| TanStack Query 5                                                                                  | Caching, retries, cancellation and persistence for cards; mutations with progress and cancel for downloads                                                                                                   |
| No state manager                                                                                  | Server state lives in TanStack Query, the open product in the URL, the rest in components                                                                                                                    |
| valibot                                                                                           | Validates WB's undocumented responses at the boundary. Modular, so only the validators in use ship                                                                                                           |
| mux.js                                                                                            | MPEG-TS → MP4 in the browser, in a worker                                                                                                                                                                    |
| client-zip                                                                                        | Builds the zip as a stream, without compression: WebP is already compressed                                                                                                                                  |
| idb                                                                                               | A thin promise wrapper over IndexedDB                                                                                                                                                                        |
| Vitest, Testing Library, fake-indexeddb, MSW                                                      | Tests and the offline dev mode                                                                                                                                                                               |
| ESLint (type-aware), Steiger, Prettier                                                            | Linting, FSD rules and formatting, all in CI                                                                                                                                                                 |

## Bundle size

The app does one quick job, often on a phone, so the page has to be usable right away. The budget
is the initial load; everything else loads when it's needed.

| What                     | When it loads                          | gzip        |
| ------------------------ | -------------------------------------- | ----------- |
| Main JS + CSS            | Page load                              | 132 + 14 KB |
| Product dialog           | Prefetched when the browser is idle    | 24 KB       |
| Remux worker (mux.js)    | When a video is assembled              | 21 KB       |
| MP4 flattener            | Only for fMP4 playlists (WB serves TS) | 2 KB        |
| "No access to WB" dialog | Only when WB doesn't answer            | 0.4 KB      |

How:

- Mantine was chosen by measured size, and only the 31 component stylesheets in use are imported.
  Mantine's cascade depends on their order, so a script checks it in CI.
- mux.js instead of ffmpeg.wasm.
- No compression in the zip.
- Dialogs, the worker and the flattener are split into lazy chunks.
- Sizes are measured after each feature that adds code.

## Tests and checks

221 tests in 49 files (Vitest + Testing Library), most of them in `shared`, where the risky logic
lives:

- **WB data:** route map and card parsing on recorded WB responses, URL formulas, article parsing
  (links, "Share" text).
- **Video:** playlist parsing, remuxing a real WB segment, MP4 flattening (sample tables, key
  frames, A/V offset).
- **Downloads:** concurrency, retries, the stall timeout, cancellation, URL fallbacks, partial
  archives.
- **Storage:** the LRU cache, history and query persistence, on fake-indexeddb.
- **UI flows:** search, photo selection, downloads, video preview, the WB availability dialog, the
  demo banner, history, error boundaries.

Coverage (`pnpm test:coverage`) counts all app code; only test helpers and fixtures are left out:

| Lines | Statements | Functions | Branches |
| ----- | ---------- | --------- | -------- |
| 87.6% | 87.2%      | 86.3%     | 79.0%    |

The untested remainder is wiring that only an end-to-end test would exercise: the entry point and
providers, the home page layout, the worker wrapper (the remuxing it calls is tested) and the
dev-only offline mode. CI fails if coverage drops below 85% (75% for branches).

`pnpm check` runs the type check, ESLint, Steiger, the Mantine CSS order check, Prettier and the
tests. It runs before every commit. CI runs the same checks with coverage, plus the build.

## Working with AI agents

The project was built with an AI coding agent (Claude Code). The developer decides scope, UX,
dependencies and architecture. The agent proposes options with a recommendation, then implements
them in small steps: change → `pnpm check` → check in a browser → review its own diff → commit.

The rules live in the repository:

- [`AGENTS.md`](AGENTS.md), for any agent: commands, FSD boundaries, WB facts that took a VPN
  capture to learn, cache versions to bump, video pitfalls, demo products for UI checks.
- [`CLAUDE.md`](CLAUDE.md) imports AGENTS.md and adds Claude Code specifics: browser checks through
  Claude in Chrome, and keeping large or sensitive files out of the agent's context.

Review caught what passing tests didn't:

- The Safari video bug was found on an iPhone; Chrome had hidden it. The fix came with tests on
  real WB bytes and a way to check video with macOS tools.
- The HTML-as-404 guard came from testing the demo by hand.
- A failing check slipped into a commit because its output was piped through `grep`, which hides
  the exit code. The commit was fixed, and the rule went into CLAUDE.md.

## What I'd add for production

- **Users outside Russia:** a CDN proxy located in Russia. Until then they only have the demo.
- **Long videos:** they are assembled in memory now. Stream them to disk instead (File System
  Access API, or a service worker serving the download as a stream).
- **Choice before download:** show the video's quality and size up front, and allow a lower
  quality.
- **Other codecs:** mux.js handles H.264 + AAC, which is what WB serves today. HEVC or AV1 would
  need a heavier remuxer loaded on demand (ffmpeg.wasm) or remuxing on a server.
- **E2E tests** in Playwright, including WebKit. They would have caught the Safari issue earlier.
- **Monitoring:**
  - Report validation and network errors (e.g. to Sentry).
  - Run a scheduled check against the live CDN from a runner in Russia, so a change in WB's
    formats shows up before users notice.
- **Storage:** request persistent storage (`navigator.storage.persist()`) and show quota errors.

## Limitations

- WB's CDN is reachable only from Russia.
- The CDN layout (route map, URL formulas, `card.json`) is undocumented and can change without
  notice. Responses are validated, so a change fails with an error instead of producing broken
  files.
- The data is only what `card.json` has. Prices, sizes and WB's `picsUpdate` are in the
  antibot-protected API.
- Videos are assembled in memory. That's fine for product videos (tens of megabytes), but not for
  long recordings.
- The demo is synthetic: it reproduces WB's formats and edge cases, not its content.

## Project structure

[Feature-Sliced Design](https://feature-sliced.design), checked by Steiger:

- `app`: entry point, providers, query persistence, styles, the offline mock.
- `pages/home`: the only page.
- `widgets`:
  - `product-media-dialog`: photos, video, downloads;
  - `history-panel`.
- `features`: `search-product`, `select-photos`, `download-photos`, `download-video`,
  `preview-video`, `manage-media-cache`, `wb-availability`, `demo-mode`.
- `entities`:
  - `product`: model, queries, video loading;
  - `history`.
- `shared`:
  - `api`: the WB CDN adapter and the demo catalog;
  - `lib`: downloads, HLS and MP4, IndexedDB, the media cache, zip, formatting;
  - `ui`.
- `tools`, outside `src`: the demo generator and dev-only Vite plugins.

## Scripts

| Script                 | What it does                                                           |
| ---------------------- | ---------------------------------------------------------------------- |
| `pnpm dev`             | Start the dev server                                                   |
| `pnpm dev:offline`     | Dev server with WB's CDN mocked from recorded responses                |
| `pnpm offline:extract` | Extract CDN responses from `research/*.har` for the offline mode       |
| `pnpm demo:generate`   | Regenerate the demo media in `public/demo` (opens a page in Chrome)    |
| `pnpm build`           | Type-check and build for production                                    |
| `pnpm preview`         | Serve the production build locally                                     |
| `pnpm check`           | Everything CI runs: types, ESLint, Steiger, CSS order, Prettier, tests |
| `pnpm test`            | Vitest in watch mode (`pnpm test:run` for a single run)                |
| `pnpm test:coverage`   | Tests with a coverage report (`coverage/index.html`)                   |
