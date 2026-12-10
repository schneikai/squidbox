import {
  type AssetFileAsset,
  type AssetFileLocation,
  type UnavailableStatus,
  cloudFileStatus,
} from './getAssetFileStatusAsync';

import { findLocalAssetFileAsync, markDownloadUsed } from '@/utils/assets/assetStorage';
import type { DownloadUrlOptions } from '@/utils/cloud-api/assets/getAssetFileDownloadUrlsAsync';
import requireAssetFileDownloadUrlsAsync from '@/utils/cloud-api/assets/requireAssetFileDownloadUrlsAsync';

// The members a caller doesn't get are undefined, so `source.status` and `source.isRemote` read on either.
// `isKeptDownload`: a local uri that is a kept download of the cloud copy, not the original.
export type AssetFileSource =
  | { uri: string; isRemote: boolean; isKeptDownload?: boolean; status?: undefined }
  | { uri?: undefined; isRemote?: undefined; isKeptDownload?: undefined; status: UnavailableStatus };

/**
 * Where to read assets' full-resolution files now (see getAssetFileStatusAsync), in the assets'
 * order: `{ uri, isRemote }`, the cloud copy's being a presigned URL (every one from a single
 * request, living `expiresIn` seconds), or `{ status }` when it can't be had. A local file is the
 * original, or else a kept download (`isKeptDownload`), marked used here so the stale sweep doesn't
 * delete it while it is read (played, shared).
 */
export default async function getAssetFileSourcesAsync(
  assets: readonly AssetFileAsset[],
  { isAuthenticated, library }: AssetFileLocation,
  options?: DownloadUrlOptions,
): Promise<AssetFileSource[]> {
  // Each asset's source, or null for a cloud copy, whose URL the one request below gets.
  const found: (AssetFileSource | null)[] = [];
  for (const asset of assets) found.push(await findSourceAsync(asset, { isAuthenticated, library }));
  const remoteKeys = assets.filter((_, index) => found[index] === null).map(({ filename }) => filename);
  const urls = await requireAssetFileDownloadUrlsAsync(remoteKeys, options);
  let next = 0;
  return found.map((source) => source ?? { uri: urls[next++], isRemote: true });
}

// An asset's source without asking the cloud: null when it is the cloud copy.
async function findSourceAsync(
  asset: AssetFileAsset,
  { isAuthenticated, library }: AssetFileLocation,
): Promise<AssetFileSource | null> {
  const local = await findLocalAssetFileAsync(asset.filename, library);
  if (local) {
    if (local.isKeptDownload) markDownloadUsed(asset.filename, library);
    return { uri: local.uri, isRemote: false, isKeptDownload: local.isKeptDownload };
  }
  const status = cloudFileStatus(asset, isAuthenticated);
  return status === 'remote' ? null : { status };
}
