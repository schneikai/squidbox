import { formatPlace } from '@squidbox/shared';
import { router, useNavigation } from 'expo-router';
import { useMemo } from 'react';
import { Text as NativeText, StyleSheet, View } from 'react-native';

import ContactHeroAvatar from './ContactHeroAvatar';
import ContactPhotosStrip from './ContactPhotosStrip';
import HandleRowsCard from './HandleRowsCard';
import PlacesField from './PlacesField';
import useListsOfContact from './useListsOfContact';

import Button from '@/components/Button';
import Chip from '@/components/Chip';
import ChipRow from '@/components/ChipRow';
import DetailScrollView from '@/components/DetailScrollView';
import Page from '@/components/Page';
import ScreenSectionHeader from '@/components/ScreenSectionHeader';
import Text from '@/components/Text';
import FloatingDetailHeader from '@/components/floating-bars/FloatingDetailHeader';
import AssetAlbums from '@/features/album-list/AssetAlbums';
import PostRows from '@/features/post-list/PostRows';
import useHaptics from '@/hooks/useHaptics';
import usePageTitleReveal from '@/hooks/usePageTitleReveal';
import useContacts from '@/providers/contacts/useContacts';
import { colors, layout, space, textStyles } from '@/styles/designTokens';
import type * as schema from '@/sync/db/schema';
import assetQuery from '@/sync/queries/assetQuery';
import { useLiveQuery } from '@/sync/useLiveQuery';
import dateToTimeAgo from '@/utils/date-time/dateToTimeAgo';

const PHOTOS_SHOWN = 6;

// The first photos a contact is on, and how many there are.
type PhotoPage = { rows: schema.AssetRow[]; count: number };

type ContactProps = { contact: schema.ContactRow };

// A contact's page, read-only: its avatar (a double tap toggles the favorite), name and the line
// under it, its note, the handles that hold something (a tap opens the profile, or a WhatsApp chat for
// the phone), its places and the lists it is in, then the photos, albums and posts it is on. The
// header's pill holds the heart and Edit, a text button like a sheet's Save (it opens Edit contact, a draft sheet, or pushed
// inside the sheet the page is in, which also deletes the contact). What is empty is left out: the
// handles, the note, and the Locations, Lists, Photos, Albums and Posts sections.
export default function Contact({ contact }: ContactProps) {
  const navigation = useNavigation();
  const haptics = useHaptics();
  const { toggleFavoriteContact } = useContacts();
  // The header bar shows the contact's name once the name in the page has scrolled under it.
  const { onScroll, titleReveal, onTitleLayout } = usePageTitleReveal();
  const lists = useListsOfContact(contact.id);
  // One scope object per contact, so the photos, albums and posts sections don't get a new one on every change.
  const scope = useMemo(() => ({ contactId: contact.id }), [contact.id]);
  const photos = usePhotos(scope);
  const subtitle = [contact.places[0] && formatPlace(contact.places[0]), `added ${dateToTimeAgo(contact.createdAt)}`]
    .filter(Boolean)
    .join(' · ');

  function handleToggleFavorite() {
    haptics.selection();
    toggleFavoriteContact(contact.id);
  }

  return (
    <Page testID="contact-screen">
      <FloatingDetailHeader
        title={contact.name}
        titleReveal={titleReveal}
        onBack={() => navigation.goBack()}
        menuSlot={
          <>
            <Button
              icon="heart"
              colorPalette="favorite"
              isSelected={contact.isFavorite}
              filled={contact.isFavorite}
              onPress={handleToggleFavorite}
              accessibilityLabel={contact.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
            />
            <Button
              variant="primary"
              label="Edit"
              onPress={() => router.navigate(`/contact/${contact.id}/edit`)}
            />
          </>
        }
      />
      <DetailScrollView onScroll={onScroll}>
        {/* The name's layout is measured from the page's content top, not the list's padded one (usePageTitleReveal). */}
        <View>
          <ContactHeroAvatar contact={contact} onDoublePress={handleToggleFavorite} />
          <NativeText style={[textStyles.title1, styles.name]} accessibilityRole="header" onLayout={onTitleLayout}>
            {contact.name}
          </NativeText>
        </View>
        <Text variant="meta" style={styles.subtitle}>
          {subtitle}
        </Text>
        {!!contact.notes && (
          <Text variant="hint" style={styles.note}>
            {contact.notes}
          </Text>
        )}

        <HandleRowsCard contact={contact} style={styles.handles} />

        {contact.places.length > 0 && (
          <>
            <ScreenSectionHeader title="Locations" />
            <PlacesField places={contact.places} />
          </>
        )}

        {!!lists?.length && (
          <>
            <ScreenSectionHeader title="Lists" isFlush />
            <ChipRow>
              {lists.map((list) => (
                <Chip
                  key={list.id}
                  label={list.name}
                  icon="list"
                  onPress={() => router.navigate(`/contact-list/${list.id}`)}
                />
              ))}
            </ChipRow>
          </>
        )}

        {!!photos?.count && (
          <>
            <ScreenSectionHeader
              title="Photos"
              isFlush
              link={
                photos.count > photos.rows.length
                  ? {
                      label: `See all ${photos.count}`,
                      onPress: () => router.navigate(`/contact/${contact.id}/photos`),
                    }
                  : undefined
              }
            />
            <ContactPhotosStrip assets={photos.rows} scope={scope} />
          </>
        )}

        <AssetAlbums scope={scope} title="Albums" />
        <PostRows scope={scope} title="Posts" />
      </DetailScrollView>
    </Page>
  );
}

function usePhotos(scope: { contactId: string }) {
  const query = assetQuery({ scope });
  return useLiveQuery<PhotoPage>((db) => query.read(db, { limit: PHOTOS_SHOWN }), query.tables, [query.descriptor]);
}

const styles = StyleSheet.create({
  name: {
    marginTop: space.lg,
    textAlign: 'center',
    color: colors.text.primary,
  },
  subtitle: {
    marginTop: space.xs,
    textAlign: 'center',
  },
  // Closer to the line above than the page's gap, as an album's notes sit under its details.
  note: {
    marginTop: space.sm,
    textAlign: 'center',
  },
  handles: {
    marginTop: layout.sectionGap,
  },
});
