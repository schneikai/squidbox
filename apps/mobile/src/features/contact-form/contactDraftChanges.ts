import type { ContactDraftState } from './contactDraftReducer';

import { type ContactFormFields, storedContactFields } from '@/features/contact-detail/contactFields';
import type { MembershipChange } from '@/providers/contacts/ContactsContext';
import changedValues from '@/utils/changedValues';
import isPresent from '@/utils/isPresent';

/**
 * What a contact's draft would write, against the seed it started from (an empty one for New
 * contact): the fields as stored (`stored`), those that changed (`fields`), the photo (`avatar`: the
 * picked one's uri, null when the stored photo was removed, undefined when it stays) and the lists it
 * joins and leaves. It `isValid` with a name, and `isDirty` when any of them changed.
 */
export type ContactDraftChanges = {
  stored: ContactFormFields;
  fields: Partial<ContactFormFields>;
  avatar: string | null | undefined;
  lists: MembershipChange;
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
  const lists = {
    added: listIds.filter((id) => !seed.listIds.includes(id)),
    removed: seed.listIds.filter((id) => !listIds.includes(id)),
  };
  return {
    stored,
    fields,
    avatar,
    lists,
    isValid: !!stored.name,
    isDirty: isPresent(fields) || avatar !== undefined || lists.added.length > 0 || lists.removed.length > 0,
  };
}
