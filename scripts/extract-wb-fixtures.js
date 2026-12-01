/**
 * Extracts WB CDN responses recorded in HAR files into offline-fixtures/ (gitignored), so the
 * app can run without access to WB: `pnpm dev:offline`.
 *
 * Usage: pnpm offline:extract [file.har ...]   (default: every research/*.har)
 *
 * To record a HAR: open a product page on wildberries.ru with DevTools → Network, check
 * "Disable cache", browse the photos and play the video, then "Export HAR".
 */
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = new URL('../offline-fixtures/', import.meta.url);

const harFiles =
  process.argv.length > 2
    ? process.argv.slice(2)
    : readdirSync('research')
        .filter((name) => name.endsWith('.har'))
        .map((name) => join('research', name));

/** Only the CDN traffic the app itself makes: no WB site assets or analytics. */
const isAppRequest = (url) =>
  /(^|\.)wbbasket\.ru$/.test(url.hostname) &&
  !url.hostname.startsWith('static-basket') &&
  (url.pathname.startsWith('/api/v3/upstreams') ||
    /\/info\/ru\/card\.json$|\/images\/|\/hls\//.test(url.pathname));

rmSync(OUT, { recursive: true, force: true });
const manifest = {};

for (const harFile of harFiles) {
  const { log } = JSON.parse(readFileSync(harFile, 'utf8'));
  for (const { request, response } of log.entries) {
    const url = new URL(request.url);
    const content = response.content ?? {};
    if (request.method !== 'GET' || response.status !== 200 || content.text === undefined) continue;
    if (!isAppRequest(url)) continue;

    // The URL parser has already resolved any "..", but stay inside OUT regardless.
    const key = url.host + url.pathname;
    const target = new URL(key, OUT);
    if (!target.href.startsWith(OUT.href)) continue;

    mkdirSync(dirname(fileURLToPath(target)), { recursive: true });
    writeFileSync(
      target,
      Buffer.from(content.text, content.encoding === 'base64' ? 'base64' : 'utf8'),
    );
    manifest[key] = { file: key, contentType: content.mimeType || 'application/octet-stream' };
  }
}

mkdirSync(OUT, { recursive: true });
writeFileSync(new URL('manifest.json', OUT), `${JSON.stringify(manifest, null, 2)}\n`);

const articles = Object.keys(manifest).flatMap(
  (key) => /\/(\d+)\/info\/ru\/card\.json$/.exec(key)?.[1] ?? [],
);
console.log(
  `Extracted ${Object.keys(manifest).length} responses from ${harFiles.length} HAR file(s) into offline-fixtures/.`,
);
console.log(`Products available offline: ${articles.join(', ') || 'none'}`);
