import type { ContactRecord } from '@squidbox/shared';

import confirmDeleteContactAsync from './confirmDeleteContactAsync';
import useContacts from './useContacts';

/**
 * Deleting a contact, as every menu offers it: `deleteContactAsync(contact, { beforeDelete })` asks
 * first (confirmDeleteContactAsync), then runs `beforeDelete` (the contact screen leaves) and deletes
 * the contact.
 */
type DeleteOptions = { beforeDelete?: () => void };

export default function useDeleteContact(): (
  contact: Pick<ContactRecord, 'id' | 'name'>,
  options?: DeleteOptions,
) => Promise<void> {
  const { setContactDeleted } = useContacts();

  return async function deleteContactAsync(contact, { beforeDelete }: DeleteOptions = {}) {
    if (!(await confirmDeleteContactAsync(contact))) return;
    beforeDelete?.();
    await setContactDeleted(contact.id);
  };
}
