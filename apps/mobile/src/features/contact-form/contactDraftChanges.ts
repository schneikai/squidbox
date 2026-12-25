import type { ContactDraftState } from './contactDraftReducer';

import { type ContactFormFields, storedContactFields } from '@/features/contact-detail/contactFields';
import type { ContactUpdate } from '@/providers/contacts/ContactsContext';
import changedValues from '@/utils/changedValues';
import idsDifference from '@/utils/idsDifference';
import isPresent from '@/utils/isPresent';

/**
 * What a contact's draft would write, against the seed it started from (an empty one for New
 * contact): the fields as stored (`stored`), those that changed (`fields`), the photo (`avatar`: the
 * picked one's uri, null when the stored photo was removed, undefined when it stays) and the lists it
 * joins and leaves. It `isValid` with a name, and `isDirty` when any of them changed.
 */
export type ContactDraftChanges = Omit<ContactUpdate, 'fields'> & {
  stored: ContactFormFields;
  fields: Partial<ContactFormFields>;
  isValid: boolean;
  isDirty: boolean;
};

export default function contactDraftChanges({
  draft,
  avatarUri,
  avatarFilename,
  listIds,
  seed,
}: ContactDraftState): ContactDraftChanges {
  const stored = storedContactFields(draft);
  const fields = changedValues(storedContactFields(seed.draft), stored);
  const avatar = avatarUri ?? (seed.avatarFilename !== null && avatarFilename === null ? null : undefined);
  const lists = idsDifference(seed.listIds, listIds);
  return {
    stored,
    fields,
    avatar,
    lists,
    isValid: !!stored.name,
    isDirty: isPresent(fields) || avatar !== undefined || lists.added.length > 0 || lists.removed.length > 0,
  };
}
