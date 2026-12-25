import type { ContactRecord } from '@squidbox/shared';

import confirmDeleteContactAsync from './confirmDeleteContactAsync';
import useContacts from './useContacts';

/**
 * Deleting a contact from a menu (a Contacts row's): `deleteContactAsync(contact)` asks first
 * (confirmDeleteContactAsync), then deletes the contact.
 */
export default function useDeleteContact(): (contact: Pick<ContactRecord, 'id' | 'name'>) => Promise<void> {
  const { setContactDeleted } = useContacts();

  return async function deleteContactAsync(contact) {
    if (!(await confirmDeleteContactAsync(contact))) return;
    await setContactDeleted(contact.id);
  };
}
