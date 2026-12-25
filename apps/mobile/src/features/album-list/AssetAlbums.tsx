import { router } from 'expo-router';
import { Text } from 'react-native';

import ScreenSectionHeader from '@/components/ScreenSectionHeader';
import ThumbnailRow from '@/components/ThumbnailRow';
import albumAssetCountText from '@/features/album-list/albumAssetCountText';
import albumLastPostedText from '@/features/album-list/albumLastPostedText';
import useAssetAlbums from '@/hooks/useAssetAlbums';
import unguarded, { type GuardPress } from '@/lib/unguarded';
import listTextStyles from '@/styles/listTextStyles';
import type { AlbumSubsetScope } from '@/sync/queries/albumQuery';
import type { LiveOptions } from '@/sync/useLiveQuery';

// `emptyText` says there are none; a `title` instead makes the rows a section of their own, left
// out while there are none.
type AssetAlbumsProps = { scope: AlbumSubsetScope; guardPress?: GuardPress } & Pick<LiveOptions, 'isLive'> &
  ({ emptyText: string; title?: never } | { title: string; emptyText?: never });

/**
 * The albums of `scope` (`{ assetIds }`: holding any of the assets; `{ contactId }`: a contact is
 * on), live and in the albums' custom order, as rows that each open their album and say when it was
 * last posted; `emptyText` shows instead while there are none (nothing until they've been read);
 * with a `title` they sit under its section header, and nothing shows while there are none.
 * `guardPress` may wrap the rows' presses (useDetailsPanelDrag's); `isLive: false` reads them once
 * (useLiveQuery's).
 */
export default function AssetAlbums({ scope, emptyText, title, guardPress = unguarded, isLive }: AssetAlbumsProps) {
  const albums = useAssetAlbums(scope, { isLive });

  if (!albums || (albums.length === 0 && title !== undefined)) return null;
  if (albums.length === 0) return <Text style={listTextStyles.meta}>{emptyText}</Text>;

  return (
    <>
      {title !== undefined && <ScreenSectionHeader title={title} isFlush />}
      {albums.map((album, index) => (
        <ThumbnailRow
          key={album.id}
          asset={album.cover}
          title={album.name}
          subtitle={`${albumAssetCountText(album.assetCount)} · ${albumLastPostedText(album)}`}
          isLast={index === albums.length - 1}
          onPress={guardPress(() => router.push(`/album/${album.id}`))}
        />
      ))}
    </>
  );
}
