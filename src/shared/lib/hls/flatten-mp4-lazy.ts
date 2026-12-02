/**
 * flattenFragmentedMp4 for the main thread, loaded on first use: only fMP4 playlists need it
 * there (WB serves MPEG-TS, which is flattened in the remux worker).
 */
export async function flattenFragmentedMp4Lazy(bytes: Uint8Array) {
  const { flattenFragmentedMp4 } = await import('./flatten-mp4');
  return flattenFragmentedMp4(bytes);
}
