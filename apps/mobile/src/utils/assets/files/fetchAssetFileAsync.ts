import { Directory, File } from 'expo-file-system';

import type { AssetFileSource } from './getAssetFileSourcesAsync';
import type { AssetFileAsset, AssetFileLocation } from './getAssetFileStatusAsync';

import { getDownloadFolderUri, markDownloadUsed } from '@/utils/assets/assetStorage';
import downloadAssetFileAsync, { type DownloadProgressOptions } from '@/utils/cloud-api/assets/downloadAssetFileAsync';
import deletePath from '@/utils/files/deletePath';

export type FetchAssetFileOptions = Pick<AssetFileLocation, 'library'> & DownloadProgressOptions;

// Resolves a local uri of an asset's full-resolution file from its source (getAssetFileSourcesAsync):
// a local one (the original, or a kept download, which the sources step marked used) as it is, or
// else the cloud copy downloaded into the asset's download folder (getDownloadFolderUri) and kept
// there for a later run, the caller included, which may read the file after it resolves
// (deleteStaleDownloadsAsync removes it a day after its last use). The download lands in the
// folder's `partial/` and moves up only once whole, and only then is it marked used, so a Cancel or
// a crash mid-download never leaves a file that gets reused; on a failure the folder goes.
// `onProgress` gets the share of the download done (0–1); `signal` cancels it.
export default async function fetchAssetFileAsync(
  asset: AssetFileAsset,
  source: Extract<AssetFileSource, { uri: string }>,
  { library, onProgress, signal }: FetchAssetFileOptions,
): Promise<string> {
  if (!source.isRemote) return source.uri;
  return downloadToKeepAsync(asset, source.uri, library, { onProgress, signal });
}

async function downloadToKeepAsync(
  asset: AssetFileAsset,
  downloadUrl: string,
  library: AssetFileLocation['library'],
  progress: DownloadProgressOptions,
): Promise<string> {
  const folder = getDownloadFolderUri(asset.filename, library);
  const partial = `${folder}partial/`;
  const uri = `${folder}${asset.filename}`;
  try {
    new Directory(partial).create({ intermediates: true, idempotent: true });
    // Moved and marked before the download's completion is acknowledged, so a file iOS woke the
    // app for is kept even when it ends the app right after.
    return await downloadAssetFileAsync(asset, downloadUrl, partial, progress, async (downloaded) => {
      await new File(downloaded).move(new File(uri), { overwrite: true });
      deletePath(partial);
      markDownloadUsed(asset.filename, library);
      return uri;
    });
  } catch (error) {
    // Best effort, so it never hides the outcome: the stale sweep gets what stays.
    try {
      deletePath(folder);
    } catch (deleteError) {
      console.warn(deleteError);
    }
    throw error;
  }
}
