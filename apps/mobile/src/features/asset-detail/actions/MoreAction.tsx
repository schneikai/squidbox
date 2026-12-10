import { PRESIGN_MAX_EXPIRES_IN } from '@squidbox/shared';
import { router } from 'expo-router';
import { Alert } from 'react-native';

import MenuButton from '@/components/MenuButton';
import MenuOption from '@/components/popup-menu-options/MenuOption';
import useCopyText from '@/hooks/useCopyText';
import type { AssetRow } from '@/sync/db/schema';
import requireAssetFileDownloadUrlsAsync from '@/utils/cloud-api/assets/requireAssetFileDownloadUrlsAsync';

type MoreActionProps = {
  asset: Pick<AssetRow, 'id' | 'filename'>;
};
export default function MoreAction({ asset }: MoreActionProps) {
  const copyText = useCopyText();

  function handleAddToAlbum() {
    router.navigate({ pathname: '/add-to-album', params: { assetIds: asset.id } });
  }

  function handleCreatePost() {
    router.navigate({ pathname: '/post-editor', params: { assetIds: asset.id } });
  }

  async function handleCopyFileUrl() {
    let url: string;
    try {
      [url] = await requireAssetFileDownloadUrlsAsync([asset.filename], { expiresIn: PRESIGN_MAX_EXPIRES_IN });
    } catch {
      Alert.alert('Error', 'Failed to get file URL.');
      return;
    }
    if (await copyText(url)) Alert.alert('Copied', 'File URL copied to clipboard.');
  }

  return (
    <MenuButton>
      <MenuOption label="Add to Album" icon="library" onPress={handleAddToAlbum} />
      <MenuOption label="Create post" icon="edit" onPress={handleCreatePost} />
      <MenuOption label="Copy file URL" icon="link" onPress={handleCopyFileUrl} />
    </MenuButton>
  );
}
