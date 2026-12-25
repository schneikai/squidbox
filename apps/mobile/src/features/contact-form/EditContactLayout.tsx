import { useLocalSearchParams } from 'expo-router';

import ContactDraftProvider from './ContactDraftProvider';
import initialContactDraftState from './initialContactDraftState';

import SheetStack from '@/components/sheet-route/SheetStack';
import useSeedOrClose from '@/hooks/useSeedOrClose';
import { CONTACT_DELETED } from '@/providers/contacts/contactDeletedMessage';
import { schema } from '@/sync/db/client';
import type { SyncDb } from '@/sync/db/types';
import listsOfContactQuery from '@/sync/queries/listsOfContactQuery';
import { readByIds } from '@/sync/readByIds';

// The form first: a deep link to a step opens over it.
export const unstable_settings = { anchor: 'index' };

/**
 * The Edit contact sheet (`/contact/<id>/edit`): the form, and its Location, Lists and photo crop
 * steps pushed inside it, sharing one draft. The draft is seeded once (useSeedOrClose), from the
 * contact and its lists as they first read, so a live update never moves what Save compares with; a
 * contact gone before it was read closes the sheet here, one gone later closes it from the form.
 */
export default function EditContactLayout() {
  const { contactId } = useLocalSearchParams<{ contactId: string }>();
  const seed = useSeedOrClose((db) => readSeed(db, contactId), contactId, CONTACT_DELETED);

  if (!seed) return null;

  return (
    <ContactDraftProvider initial={seed} stepsPath={`/contact/${contactId}/edit`}>
      <SheetStack />
    </ContactDraftProvider>
  );
}

// The contact and the ids of the lists it is in, as of one moment; null when it is gone.
function readSeed(db: SyncDb, contactId: string) {
  return db.transaction(async (tx) => {
    const [contact] = await readByIds(tx, schema.contacts, [contactId]);
    if (!contact || contact.deletedAt) return null;
    const lists = await listsOfContactQuery(tx, contactId);
    return initialContactDraftState(
      contact,
      lists.map((list) => list.id),
    );
  });
}
