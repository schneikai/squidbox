import { useLocalSearchParams } from 'expo-router';

import Contact from './Contact';

import useCloseWhenGone from '@/hooks/useCloseWhenGone';
import { CONTACT_DELETED } from '@/providers/contacts/contactDeletedMessage';
import { schema } from '@/sync/db/client';
import { useLiveRecord } from '@/sync/useLiveRecord';

export default function ContactScreen() {
  const { contactId } = useLocalSearchParams<{ contactId: string }>();
  const contact = useLiveRecord(schema.contacts, contactId);
  useCloseWhenGone(contact, CONTACT_DELETED);

  if (!contact) return null;

  return <Contact contact={contact} />;
}
