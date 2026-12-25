import getAssetFileDownloadUrlsAsync, { type DownloadUrlOptions } from './getAssetFileDownloadUrlsAsync';

// Presigned GET URLs for asset files, in the keys' order, from one request (none for no keys).
// Throws for a key the response has no URL for.
export default async function requireAssetFileDownloadUrlsAsync(
  fileKeys: readonly string[],
  options?: DownloadUrlOptions,
): Promise<string[]> {
  if (fileKeys.length === 0) return [];
  const urls = new Map(await getAssetFileDownloadUrlsAsync([...fileKeys], options));
  return fileKeys.map((key) => {
    const url = urls.get(key);
    if (!url) throw new Error(`No download URL for ${key}`);
    return url;
  });
}
