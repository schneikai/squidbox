import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';

import ContactDraftProvider from './ContactDraftProvider';
import EditedContactContext from './EditedContactContext';
import type { ContactDraftState } from './contactDraftReducer';
import initialContactDraftState from './initialContactDraftState';

import SheetStack from '@/components/sheet-route/SheetStack';
import useListsOfContact from '@/features/contact-detail/useListsOfContact';
import useCloseWhenGone from '@/hooks/useCloseWhenGone';
import { schema } from '@/sync/db/client';
import { useLiveRecord } from '@/sync/useLiveRecord';

// The form first: a deep link to a step opens over it.
export const unstable_settings = { anchor: 'index' };

/**
 * The Edit contact sheet (`/contact/<id>/edit`): the form, and its Location, Lists and photo crop
 * steps pushed inside it, sharing one draft. The draft is seeded once, from the contact and its
 * lists as they first read, so a live update never moves what Save compares with. Once seeded it
 * stays up after the contact goes, so the form's own way out (its Delete, or a delete from another
 * device) closes it; a contact gone before it was read closes it here.
 */
export default function EditContactLayout() {
  const { contactId } = useLocalSearchParams<{ contactId: string }>();
  const contact = useLiveRecord(schema.contacts, contactId);
  const lists = useListsOfContact(contactId);
  const [seed, setSeed] = useState<ContactDraftState | null>(null);
  const edited = useMemo(() => ({ contact: contact ?? null }), [contact]);
  if (!seed && contact && lists)
    setSeed(
      initialContactDraftState(
        contact,
        lists.map((list) => list.id),
      ),
    );
  useCloseWhenGone(seed ? undefined : contact, 'This contact was deleted');

  if (!seed) return null;

  return (
    <EditedContactContext value={edited}>
      <ContactDraftProvider initial={seed}>
        <SheetStack />
      </ContactDraftProvider>
    </EditedContactContext>
  );
}
