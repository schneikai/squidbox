import type nativeFetchAssetFileAsync from './fetchAssetFileAsync';
import type { FetchAssetFileOptions } from './fetchAssetFileAsync';
import type { AssetFileSource } from './getAssetFileSourcesAsync';
import type { AssetFileAsset } from './getAssetFileStatusAsync';

// Web keeps no files (library/fs.web.ts): every source is the cloud copy's presigned URL, which the
// share fetches itself (shareFilesAsync.web.ts). It takes what the native one takes.
export default fetchAssetFileAsync satisfies typeof nativeFetchAssetFileAsync;

async function fetchAssetFileAsync(
  _asset: AssetFileAsset,
  source: Extract<AssetFileSource, { uri: string }>,
  _options: FetchAssetFileOptions,
): Promise<string> {
  return source.uri;
}
