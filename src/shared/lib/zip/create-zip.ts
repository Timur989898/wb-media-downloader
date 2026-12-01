import { downloadZip } from 'client-zip';

export type ZipEntry = {
  name: string;
  blob: Blob;
};

/**
 * Packs files into a zip without compression: photos and videos are already compressed, so
 * deflate would burn CPU for ~0% gain. client-zip streams the entries (no extra copies in
 * memory) and weighs ~2.6 KB gz.
 */
export function createZip(entries: readonly ZipEntry[], lastModified = new Date()) {
  const seen = new Set<string>();
  for (const { name } of entries) {
    // Unzip tools silently overwrite duplicates, so a clash would lose files.
    if (seen.has(name)) throw new Error(`Duplicate file name in zip: ${name}`);
    seen.add(name);
  }

  return downloadZip(entries.map(({ name, blob }) => ({ name, input: blob, lastModified }))).blob();
}
