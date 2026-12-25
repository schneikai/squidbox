import type { AssetRecord } from '@squidbox/shared';

import { libraryClosedSignal } from '@/library/current';
import { removeAssetFiles } from '@/library/fs';
import useOpenLibrary from '@/library/useOpenLibrary';
import getPickedAssetMetadataAsync from '@/providers/assets/getPickedAssetMetadataAsync';
import useAssets from '@/providers/assets/useAssets';
import buildAssetAsync from '@/utils/assets/buildAssetAsync';
import imagePickerMediaTypeToAssetMediaType from '@/utils/assets/imagePickerMediaTypeToAssetMediaType';
import pickImageFromMediaLibrary from '@/utils/media-library/pickImageFromMediaLibrary';

type AddAssetsOptions = {
  onStart?: () => void;
  onProgress?: (percent: number) => void;
  onFinish?: () => void;
};

export default function useAddAssetsFromCameraRoll({ onStart, onProgress, onFinish }: AddAssetsOptions) {
  const { addAssetsAsync } = useAssets();
  const { paths: library } = useOpenLibrary();

  async function addAssetsFromCameraRollAsync(): Promise<AssetRecord[]> {
    // This screen's library: a sign-in while the picker is up closes it.
    const libraryClosed = libraryClosedSignal();
    try {
      // The picker only resolves once iOS has exported the picked files, which can take seconds.
      // Starting the progress overlay as the picker opens means it is already showing when the
      // picker closes, instead of a silent pause before the new assets appear. `exif` reads each
      // photo's date taken and place off its file, for when Photos can't give them.
      const imagePickerResults = await pickImageFromMediaLibrary({ onOpen: onStart, exif: true });
      if (!imagePickerResults || imagePickerResults.length === 0) return [];

      // The files go into this screen's library; the records must too (a sign-in meanwhile would
      // open another one), else the files are removed again.
      const newAssets: AssetRecord[] = [];
      try {
        for (const result of imagePickerResults) {
          // Its details only (the picker exported the file): from Photos, else from the file itself.
          const assetInfo = await getPickedAssetMetadataAsync(result);
          const newAsset = await buildAssetAsync(
            {
              // iOS always exports these with a picked file; one missing stays out, so newRecord's
              // schema parse rejects the asset, as it always has (never 0, a wrong size).
              mediaLibraryAssetId: result.assetId ?? undefined,
              sourceFileUri: result.uri,
              mediaType: imagePickerMediaTypeToAssetMediaType(result.type),
              // Whole numbers, as the shared asset schema has them.
              fileSize: result.fileSize === undefined ? undefined : Math.round(result.fileSize),
              width: Math.round(result.width),
              height: Math.round(result.height),
              duration: result.duration,
              isFavorite: assetInfo.isFavorite,
              takenAt: assetInfo.creationTime == null ? null : Math.round(assetInfo.creationTime),
              originalFilename: assetInfo.filename,
              latitude: assetInfo.location?.latitude ?? null,
              longitude: assetInfo.location?.longitude ?? null,
            },
            library,
          );
          newAssets.push(newAsset);
          onProgress?.((newAssets.length / imagePickerResults.length) * 100);
        }
        if (libraryClosed.aborted) throw new Error('The library changed while the photos were added');
      } catch (e) {
        await removeAssetFiles(newAssets, library);
        throw e;
      }

      if (newAssets.length) await addAssetsAsync(newAssets);
      return newAssets;
    } finally {
      // Hide only once the assets are saved, so they are in the list when the overlay goes away.
      if (onFinish) onFinish();
    }
  }

  return addAssetsFromCameraRollAsync;
}
