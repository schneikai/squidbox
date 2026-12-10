import type { AssetFileAsset, AvailableAssetFile, FoundAssetFile, UnavailableStatus } from './getAssetFileStatusAsync';
import isUnavailableStatus from './isUnavailableStatus';

import type { LibraryPaths } from '@/library/libraryPaths';
import { markDownloadUsed } from '@/utils/assets/assetStorage';
import type { DownloadUrlOptions } from '@/utils/cloud-api/assets/getAssetFileDownloadUrlsAsync';
import requireAssetFileDownloadUrlsAsync from '@/utils/cloud-api/assets/requireAssetFileDownloadUrlsAsync';

// Where to read a file that can be had. The members a caller doesn't get are undefined, so
// `source.status` and `source.isRemote` read on either.
export type AssetFileSource =
  | { uri: string; isRemote: boolean; status?: undefined }
  | { uri?: undefined; isRemote?: undefined; status: UnavailableStatus };
type FileSource = Extract<AssetFileSource, { uri: string }>;
type FoundFile<F> = { asset: AssetFileAsset; found: F };

/**
 * Where to read assets' full-resolution files now, from what getAssetFileStatusAsync found of each,
 * in the same order: `{ uri, isRemote }`, the cloud copy's being a presigned URL (every one from a
 * single request, living `expiresIn` seconds), or `{ status }` when it can't be had. A local file is
 * the original, or else a kept download, marked used here so the stale sweep doesn't delete it while
 * it is read (played, shared).
 */
export default function getAssetFileSourcesAsync(
  files: readonly FoundFile<AvailableAssetFile>[],
  library: LibraryPaths,
  options?: DownloadUrlOptions,
): Promise<FileSource[]>;
export default function getAssetFileSourcesAsync(
  files: readonly FoundFile<FoundAssetFile>[],
  library: LibraryPaths,
  options?: DownloadUrlOptions,
): Promise<AssetFileSource[]>;
export default async function getAssetFileSourcesAsync(
  files: readonly FoundFile<FoundAssetFile>[],
  library: LibraryPaths,
  options?: DownloadUrlOptions,
): Promise<AssetFileSource[]> {
  const remoteKeys = files.filter(({ found }) => found.status === 'remote').map(({ asset }) => asset.filename);
  const urls = await requireAssetFileDownloadUrlsAsync(remoteKeys, options);
  let next = 0;
  return files.map(({ asset, found }) => {
    if (isUnavailableStatus(found)) return { status: found.status };
    if (found.status === 'remote') return { uri: urls[next++], isRemote: true };
    if (found.isKeptDownload) markDownloadUsed(asset.filename, library);
    return { uri: found.uri, isRemote: false };
  });
}
