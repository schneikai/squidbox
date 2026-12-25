import { router } from 'expo-router';
import { Text } from 'react-native';

import ScreenSectionHeader from '@/components/ScreenSectionHeader';
import ThumbnailRow from '@/components/ThumbnailRow';
import { MIN_REREAD_INTERVAL } from '@/constants';
import unguarded, { type GuardPress } from '@/lib/unguarded';
import listTextStyles from '@/styles/listTextStyles';
import postQuery, { type PostListRow, type PostQueryScope } from '@/sync/queries/postQuery';
import { useLiveQuery } from '@/sync/useLiveQuery';
import dateToTimeAgo from '@/utils/date-time/dateToTimeAgo';

// `emptyText` says there are none; a `title` instead makes the rows a section of their own, left
// out while there are none.
type PostRowsProps = {
  scope: PostQueryScope;
  limit?: number;
  guardPress?: GuardPress;
  isLive?: boolean;
} & ({ emptyText: string; title?: never } | { title: string; emptyText?: never });

/**
 * Every post in `scope` (postQuery's), newest first by postedAt (never-posted ones last), as rows
 * that each show the post's first asset, its caption and when it was posted, and open the post;
 * `emptyText` shows instead while there are none (nothing until they've been read); with a `title`
 * they sit under its section header, and nothing shows while there are none. `limit` reads
 * only the newest `limit` (no `limit` reads them all). `guardPress` may wrap the rows' presses
 * (useDetailsPanelDrag's); `isLive: false` reads them once (useLiveQuery's).
 */
export default function PostRows({ scope, emptyText, title, limit, guardPress = unguarded, isLive }: PostRowsProps) {
  const posts = useScopePosts(scope, limit, isLive);

  if (!posts || (posts.length === 0 && title !== undefined)) return null;
  if (posts.length === 0) return <Text style={listTextStyles.meta}>{emptyText}</Text>;

  return (
    <>
      {title !== undefined && <ScreenSectionHeader title={title} isFlush />}
      {posts.map((post, index) => (
        <ThumbnailRow
          key={post.id}
          asset={post.postAssets[0]?.asset}
          {...postRowText(post)}
          isLast={index === posts.length - 1}
          onPress={guardPress(() => router.navigate(`/post/${post.id}`))}
        />
      ))}
    </>
  );
}

// The caption over when it was posted; a post without a caption shows only the date.
function postRowText(post: PostListRow) {
  const posted = post.postedAt ? dateToTimeAgo(post.postedAt) : 'Not posted yet';
  const caption = post.text?.trim();
  return caption ? { title: caption, subtitle: posted } : { title: posted };
}

function useScopePosts(scope: PostQueryScope, limit: number | undefined, isLive: boolean | undefined) {
  const query = postQuery({ scope });
  return useLiveQuery(
    (db) => query.readRows(db, { limit, firstAssetOnly: true }),
    query.tables,
    [query.descriptor, limit],
    { minInterval: MIN_REREAD_INTERVAL, isLive },
  );
}
