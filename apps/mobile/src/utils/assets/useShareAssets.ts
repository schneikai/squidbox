import { Alert } from 'react-native';

import type { AssetFileAsset } from '@/utils/assets/files/getAssetFileStatusAsync';
import useRunWithAssetFiles from '@/utils/assets/files/useRunWithAssetFiles';
import apiErrorMessage from '@/utils/cloud-api/apiErrorMessage';
import shareFilesAsync from '@/utils/files/shareFilesAsync';

const FAILURE_TITLE = "Couldn't share";
// What a share whose files landed while Squidbox was away waits with: the sheet opens on the tap.
const READY = { title: 'Ready to share', actionLabel: 'Share' };

// Opens the system share sheet with assets' full-resolution files, all at once, after every one is
// at hand (the progress ring follows the downloads; Cancel opens nothing), or says there is nothing
// to share. When the files land while Squidbox is away, the overlay waits with Ready to share, and
// the sheet opens on its Share. Only where canShareFiles.
export default function useShareAssets() {
  const runWithAssetFilesAsync = useRunWithAssetFiles();

  async function shareAssetsAsync(assets: readonly AssetFileAsset[]): Promise<void> {
    if (assets.length === 0) {
      Alert.alert('Nothing to share', 'There are no photos or videos to share.');
      return;
    }

    const files = await runWithAssetFilesAsync(assets, { failureTitle: FAILURE_TITLE, ready: READY });
    if (!files) return;

    try {
      await shareFilesAsync(files.map(({ asset, uri }) => ({ uri, filename: asset.filename })));
    } catch (error) {
      Alert.alert(FAILURE_TITLE, apiErrorMessage(error));
    }
  }

  return shareAssetsAsync;
}
