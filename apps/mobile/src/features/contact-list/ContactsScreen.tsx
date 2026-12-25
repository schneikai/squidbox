import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { type ListRenderItemInfo, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import ContactAvatarRow from './ContactAvatarRow';
import ContactMenuRow from './ContactMenuRow';
import PinnedRowEmpty from './PinnedRowEmpty';
import contactFilterOptions from './contactFilterOptions';
import contactSortOptions from './contactSortOptions';
import useContactSort from './useContactSort';
import usePinnedContactList from './usePinnedContactList';

import EmptyState from '@/components/EmptyState';
import type { IconName } from '@/components/Icon';
import ScreenSectionHeader from '@/components/ScreenSectionHeader';
import FloatingActionsBar from '@/components/floating-bars/FloatingActionsBar';
import FloatingHeader from '@/components/floating-bars/FloatingHeader';
import useListControls from '@/hooks/useListControls';
import useListRefCallback from '@/hooks/useListRefCallback';
import useScreenPadding from '@/hooks/useScreenPadding';
import useScrollY from '@/hooks/useScrollY';
import { layout } from '@/styles/designTokens';
import { type BuiltInContactList, builtInContactList } from '@/sync/queries/builtInContactLists';
import contactQuery, { type ContactFilter, type ContactSort, type ContactSummary } from '@/sync/queries/contactQuery';
import { usePagedQuery } from '@/sync/usePagedQuery';
import pluralizeText from '@/utils/pluralizeText';

const PAGE_SIZE = 100;
const PINNED_PAGE_SIZE = 30;
const keyExtractor = (contact: ContactSummary) => contact.id;

// What an empty built-in list pinned at the top shows in its empty slot, and how it fills.
const PINNED_EMPTY_ICONS: Record<BuiltInContactList['id'], IconName> = {
  favorites: 'heart',
  tagged: 'tag',
  deleted: 'trash',
};
const PINNED_EMPTY_HINTS: Record<BuiltInContactList['id'], string> = {
  favorites: "Double-tap a contact's photo to add one.",
  tagged: 'Tag people on a photo to see them here.',
  deleted: 'Contacts you delete wait here until you restore them.',
};

// The Contacts tab: favorites first as a row of avatars (or the list pinned in their place: tapping the row's name picks it),
// then everyone, by name or recently added, searched, sorted and filtered (Favorites, Tagged) in the floating bar. All lists, at the end of the
// pinned row's header, pushes the contact lists (ContactListsScreen). + adds a contact.
export default function ContactsScreen() {
  const { paddingTop, paddingBottom } = useScreenPadding('main');
  const { sortOrder, setSortOrder } = useContactSort('contacts');
  const {
    listRef,
    sort,
    activeFilter,
    toggleFilter,
    searchBar,
    searchText: search,
  } = useListControls<ContactSort, ContactFilter>({ onSort: setSortOrder });
  const attachList = useListRefCallback(listRef);
  const { onScroll, scrollY } = useScrollY();

  // Trimmed, so a trailing space doesn't read the list again. A search or a filter narrows the list: the pinned row
  // makes way for its matches.
  const isNarrowed = !!search || activeFilter.length > 0;
  const query = contactQuery({ scope: 'all', filter: activeFilter, search, sort: sortOrder, withLists: true });
  const { rows, count, loadMore } = usePagedQuery(query, PAGE_SIZE);
  // What is pinned in place of Favorites, and whether there is anything else to pin (the name's tap).
  const pin = usePinnedContactList({ isLive: !isNarrowed });
  const pinned = pin.pinned ?? null;
  const canChangePin = pin.canPinBuiltIn || !!pin.lists?.length;
  // Paged as the row scrolls: Tagged can hold nearly everyone.
  const {
    rows: pinnedContacts,
    isCurrent: isPinnedCurrent,
    loadMore: loadMorePinned,
  } = usePagedQuery(contactQuery({ scope: pinned?.scope ?? 'favorites' }), PINNED_PAGE_SIZE, { isLive: !isNarrowed });
  // The tab first shows once the pin and its contacts are read too, so the pinned row doesn't land a moment
  // after the list and push it down. From then on it stays: a new pin or search keeps the last rows until its own land.
  const [isShown, setIsShown] = useState(false);
  if (!isShown && rows && pin.pinned !== undefined && isPinnedCurrent) setIsShown(true);
  // Deleted contacts, read only while there are no others: their list stays reachable (All lists) to restore them.
  const { count: deletedCount } = usePagedQuery(contactQuery({ scope: 'deleted' }), 1, { isLive: count === 0 });
  // The pinned row (its header: its name, All lists; then its avatars, or its empty slot) heads the tab whenever it
  // isn't searching, even while it is empty, so its name can change it; not while there is no one to put in a list.
  const hasContacts = !!count || !!deletedCount;
  const hasPinned = isShown && !isNarrowed && !!pinnedContacts && hasContacts;
  const pinnedBuiltIn = builtInContactList(pinned?.id ?? 'favorites');
  const data = (isShown && rows) || [];
  const lastIndex = data.length - 1;
  // Stable while the rows' count is, so a keystroke doesn't re-render every row (ContactRow is memo).
  const renderItem = useCallback(
    ({ item: contact, index }: ListRenderItemInfo<ContactSummary>) => (
      <ContactMenuRow contact={contact} isFirst={index === 0} isLast={index === lastIndex} />
    ),
    [lastIndex],
  );

  const header = (
    <View>
      {hasPinned && (
        <ScreenSectionHeader
          title={pinned?.name ?? 'Favorites'}
          size="small"
          isFirst
          onTitlePress={canChangePin ? () => router.navigate('/pin-contact-list') : undefined}
          titleHint="Choose what to pin"
          link={{ label: 'All lists', onPress: () => router.navigate('/contact-lists') }}
        />
      )}
      {hasPinned &&
        (pinnedContacts.length ? (
          <ContactAvatarRow contacts={pinnedContacts} loadMore={loadMorePinned} />
        ) : pinnedBuiltIn ? (
          <PinnedRowEmpty
            icon={PINNED_EMPTY_ICONS[pinnedBuiltIn.id]}
            title={pinnedBuiltIn.emptyTitle}
            hint={PINNED_EMPTY_HINTS[pinnedBuiltIn.id]}
          />
        ) : (
          <PinnedRowEmpty
            icon="add"
            title="No contacts in this list yet"
            hint="Tap the circle to add people to it."
            onPress={() => router.navigate({ pathname: '/add-contacts', params: { listId: pinned!.id } })}
            accessibilityLabel="Add contacts"
          />
        ))}
      {isShown && !!count && (
        <ScreenSectionHeader
          title={pluralizeText('1 contact', `${count.toLocaleString()} contacts`, count)}
          size="small"
          isFirst={!hasPinned}
        />
      )}
      {isShown && count === 0 && (
        <EmptyState
          icon={isNarrowed ? 'search' : 'contacts'}
          title={isNarrowed ? 'No contacts match' : 'No contacts yet'}
          subtitle={isNarrowed ? undefined : 'Tap + to add the people you work with.'}
        />
      )}
    </View>
  );

  return (
    <View testID="contacts-screen" style={{ flex: 1 }}>
      <FloatingHeader title="Contacts" scrollY={scrollY} onAdd={() => router.navigate('/new-contact')} />
      <Animated.FlatList
        ref={attachList}
        data={data}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        ListHeaderComponent={header}
        contentContainerStyle={[styles.content, { paddingTop, paddingBottom }]}
        onEndReached={rows ? loadMore : undefined}
        onEndReachedThreshold={2}
        onScroll={onScroll}
        scrollEventThrottle={16}
        keyboardDismissMode="on-drag"
        style={styles.list}
      />
      <FloatingActionsBar
        search={searchBar}
        placeholder="Search contacts…"
        sortOrder={sortOrder}
        sortOptions={contactSortOptions}
        onSort={sort}
        activeFilter={activeFilter}
        filterOptions={contactFilterOptions}
        onFilter={toggleFilter}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    flex: 1,
  },
  content: {
    paddingHorizontal: layout.sideGutter,
  },
});
