import type { AssetRecord } from '@squidbox/shared';

import type { LibraryPaths } from '@/library/libraryPaths';
import { findLocalAssetFileAsync } from '@/utils/assets/assetStorage';

export type AssetFileStatus = 'local' | 'remote' | 'notUploaded' | 'signedOut';
// Why a file can't be had (assetFileUnavailableMessages says it).
export type UnavailableStatus = Exclude<AssetFileStatus, 'local' | 'remote'>;
// What finding an asset's full-resolution file reads of it.
export type AssetFileAsset = Pick<AssetRecord, 'filename' | 'isFileSynced'>;
export type AssetFileLocation = { isAuthenticated: boolean; library: LibraryPaths };
// What getAssetFileStatusAsync finds: a file that can be had (a local one with its uri), or why not.
export type AvailableAssetFile = { status: 'local'; uri: string; isKeptDownload: boolean } | { status: 'remote' };
export type FoundAssetFile = AvailableAssetFile | { status: UnavailableStatus };

// Where an asset's full-resolution file can be had, without asking the cloud for it: 'local' (on this
// device: findLocalAssetFileAsync, the original or else a kept download, with its `uri`; never on
// web), 'remote' (the cloud copy), or why it can't: 'notUploaded' (neither here nor in the cloud
// yet) or 'signedOut'. getAssetFileSourcesAsync takes it on to where to read the file.
export default async function getAssetFileStatusAsync(
  asset: AssetFileAsset,
  { isAuthenticated, library }: AssetFileLocation,
): Promise<FoundAssetFile> {
  const local = await findLocalAssetFileAsync(asset.filename, library);
  if (local) return { status: 'local', ...local };
  return { status: cloudFileStatus(asset, isAuthenticated) };
}

// Where the file can be had when this device has none.
export function cloudFileStatus(asset: AssetFileAsset, isAuthenticated: boolean): Exclude<AssetFileStatus, 'local'> {
  if (!asset.isFileSynced) return 'notUploaded';
  return isAuthenticated ? 'remote' : 'signedOut';
}
