import type { ContactListRecord, ContactRecord } from '@squidbox/shared';
import { createContext } from 'react';

import type { ContactEdit } from '@/sync/contactsRepository';
import type { MembershipChange } from '@/sync/membershipRepository';

// Edit contact's Save: the changed fields, the place edits, the photo (a uri for a new one, null to
// remove it, undefined to leave it) and the lists the contact joins and leaves, in one write.
export type ContactUpdate = Omit<ContactEdit, 'avatarFilename'> & { avatar: string | null | undefined };

export type ContactsContextValue = {
  addContact: (
    fields: Partial<ContactRecord>,
    options?: { avatarUri?: string | null; listIds?: string[] },
  ) => Promise<{ contact: ContactRecord; avatarError: unknown }>;
  toggleFavoriteContact: (id: string) => Promise<void>;
  updateContact: (id: string, update: ContactUpdate) => Promise<{ avatarError: unknown }>;
  setContactDeleted: (id: string) => Promise<void>;
  restoreContact: (id: string) => Promise<void>;
  addList: (name: string) => Promise<ContactListRecord>;
  updateList: (id: string, fields: Partial<ContactListRecord>) => Promise<void>;
  setListDeleted: (id: string) => Promise<void>;
  // Pins a list of the user's or a built-in one (by id) to the top of Contacts; null or Favorites'
  // id for Favorites again.
  pinList: (id: string | null) => Promise<void>;
  addToLists: (contactIds: string[], listIds: string[]) => Promise<void>;
  changeListContacts: (listId: string, change: MembershipChange) => Promise<void>;
  changePhotoContacts: (assetId: string, change: MembershipChange) => Promise<void>;
  addContactsToPhotos: (assetIds: string[], contactIds: string[]) => Promise<void>;
  changeContactsOnAlbumPhotos: (albumId: string, change: MembershipChange) => Promise<void>;
};

const ContactsContext = createContext<ContactsContextValue | null>(null);

export default ContactsContext;
