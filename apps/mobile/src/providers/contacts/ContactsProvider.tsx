import {
  CONTACT_HANDLE_FIELDS,
  contactCollection,
  contactListCollection,
  type ContactListRecord,
  type ContactRecord,
} from '@squidbox/shared';
import { type ReactNode, useMemo } from 'react';

import ContactsContext, { type ContactsContextValue } from './ContactsContext';

import type { LibraryPaths } from '@/library/libraryPaths';
import useOpenLibrary from '@/library/useOpenLibrary';
import makeAvatarAsync from '@/providers/contacts/makeAvatarAsync';
import * as lists from '@/sync/contactListsRepository';
import * as contacts from '@/sync/contactsRepository';
import { contactLinks, contactListMembers } from '@/sync/membershipRepository';
import { addToPhotos, removeFromPhotos } from '@/sync/photoContacts';
import { builtInContactList } from '@/sync/queries/builtInContactLists';
import readPhotoIdsOf from '@/sync/readPhotoIdsOf';
import written from '@/sync/written';
import { deleteAvatar } from '@/utils/assets/assetStorage';
import getNewItemId from '@/utils/getNewItemId';
import newRecord from '@/utils/newRecord';

const CONTACT_DEFAULTS: Partial<ContactRecord> = {
  isFavorite: false,
  favoritedAt: null,
  notes: null,
  ...Object.fromEntries(CONTACT_HANDLE_FIELDS.map((field) => [field, null])),
  phoneNumber: null,
  places: [],
  avatarFilename: null,
};
const LIST_DEFAULTS: Partial<ContactListRecord> = { notes: null };

type ContactsProviderProps = { children: ReactNode };

// The contact and contact list writes. Membership lives in the contact_list_members edge collection
// and the contacts on a photo in contact_links (membershipRepository, photoContacts); a user action
// that writes a record and its edges commits once. Screens read through their own live queries
// (contactQuery, contactListQuery).
export default function ContactsProvider({ children }: ContactsProviderProps) {
  const { paths: library, userId } = useOpenLibrary();
  const value = useMemo<ContactsContextValue>(
    () => ({
      // A new contact with its photo (made from `avatarUri` first: a record never names a file that
      // isn't there) and in `listIds`, in one write. A photo that can't be made is returned as
      // `avatarError`, and the contact is added without it.
      addContact: async (fields, { avatarUri, listIds = [] } = {}) => {
        const record = newRecord(contactCollection, CONTACT_DEFAULTS, fields);
        let avatarFilename: string | null = null;
        let avatarError: unknown = null;
        if (avatarUri) {
          try {
            avatarFilename = await makeNewAvatar(record.id, avatarUri, library);
          } catch (error) {
            avatarError = error;
          }
        }
        const contact = await written(async (tx) => {
          const created = await contacts.create(tx, { ...record, avatarFilename });
          await contactListMembers.addToEach(
            tx,
            listIds.map((listId) => ({ listId })),
            [created.id],
            getNewItemId,
          );
          return created;
        });
        return { contact, avatarError };
      },
      toggleFavoriteContact: (id) => written((tx) => contacts.toggleFavorite(tx, id)),
      // Edit contact's Save, in one write (contacts.edit): the changed fields, the place edits, the
      // photo (`avatar`: a uri to make the new one from, null to remove it) and the lists it joins and
      // leaves. A new photo is made first, under a new name (makeNewAvatar), so a record never names a
      // file that isn't there and a device holding the old one never shows it for the new; the sync
      // uploads it before it pushes the contact. The photo it replaces is read in the same write, so of
      // two quick changes each deletes the one it replaced, and none is left behind. As in addContact,
      // a photo that can't be made is returned as `avatarError` and the rest is saved without it; one
      // made for a write that fails or finds the contact gone is deleted again. A contact gone
      // meanwhile writes nothing and resolves: the screens on it close and say why.
      updateContact: async (id, { avatar, ...edit }) => {
        let avatarFilename: string | null | undefined = avatar === null ? null : undefined;
        let avatarError: unknown = null;
        if (avatar) {
          try {
            avatarFilename = await makeNewAvatar(id, avatar, library);
          } catch (error) {
            avatarError = error;
          }
        }
        const made = avatarFilename;
        const dropMade = () => {
          if (made) deleteAvatar(made, library);
        };
        let replaced: string | null | undefined;
        try {
          replaced = await written((tx) => contacts.edit(tx, id, { ...edit, avatarFilename }, getNewItemId));
        } catch (error) {
          dropMade();
          throw error;
        }
        if (replaced === undefined) dropMade();
        else if (replaced) deleteAvatar(replaced, library);
        return { avatarError };
      },
      setContactDeleted: (id) => written((tx) => contacts.deleteContact(tx, id)),
      // Brings a deleted contact back (Deleted's rows) where it was: its photo, lists and tags.
      restoreContact: (id) => written((tx) => contacts.restore(tx, id)),
      addList: (name) => written((tx) => lists.create(tx, newRecord(contactListCollection, LIST_DEFAULTS, { name }))),
      updateList: (id, fields) => written((tx) => lists.update(tx, id, fields)),
      setListDeleted: (id) =>
        written(async (tx) => {
          await lists.remove(tx, [id]);
          await contactListMembers.tombstoneWhere(tx, { listId: id });
        }),
      pinList: (id) => {
        const builtIn = builtInContactList(id ?? undefined);
        const target = !id || builtIn?.id === 'favorites' ? null : builtIn ? { builtInId: id } : { listId: id };
        return written((tx) => lists.pin(tx, target, userId));
      },
      addToLists: (contactIds, listIds) =>
        written((tx) =>
          contactListMembers.addToEach(
            tx,
            listIds.map((listId) => ({ listId })),
            contactIds,
            getNewItemId,
          ),
        ),
      // `{ added, removed }`: the contacts that join the list and those that leave it; the others
      // stay as they are, so another device's change meanwhile is kept.
      changeListContacts: (listId, change) =>
        written((tx) => contactListMembers.change(tx, { listId }, change, getNewItemId)),
      // `{ added, removed }`: the contacts put on the photo and those taken off it; the others stay
      // as they are. The only way a link is removed.
      changePhotoContacts: (assetId, change) =>
        written((tx) => contactLinks.change(tx, { targetType: 'asset', targetId: assetId }, change, getNewItemId)),
      // Puts the contacts on every one of the photos; those already on one stay as they are.
      addContactsToPhotos: (assetIds, contactIds) =>
        written((tx) => addToPhotos(tx, assetIds, contactIds, getNewItemId)),
      // Puts the added contacts on every photo of the album, as it holds them when this writes, and
      // takes the removed ones off them all, in one write.
      changeContactsOnAlbumPhotos: (albumId, { added, removed }) =>
        written(async (tx) => {
          const photoIds = await readPhotoIdsOf(tx, { albumId });
          await removeFromPhotos(tx, photoIds, removed);
          await addToPhotos(tx, photoIds, added, getNewItemId);
        }),
    }),
    [library, userId],
  );

  return <ContactsContext.Provider value={value}>{children}</ContactsContext.Provider>;
}

// Makes a contact's photo from `uri` (makeAvatarAsync) under a name new for every photo,
// `avatar-<contactId>-<new id>.jpg`, and resolves to that name.
async function makeNewAvatar(contactId: string, uri: string, library: LibraryPaths): Promise<string> {
  const avatarFilename = `avatar-${contactId}-${getNewItemId()}.jpg`;
  await makeAvatarAsync(uri, avatarFilename, library);
  return avatarFilename;
}
