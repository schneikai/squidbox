import type { ContactDraftState } from './contactDraftReducer';
import idsDifference from './idsDifference';

import { type ContactFormFields, storedContactFields } from '@/features/contact-detail/contactFields';
import type { ContactUpdate } from '@/providers/contacts/ContactsContext';
import changedValues from '@/utils/changedValues';
import placeEdits from '@/utils/contacts/placeEdits';
import isPresent from '@/utils/isPresent';

/**
 * What a contact's draft would write, against the seed it started from (an empty one for New
 * contact): the fields as stored (`stored`), those that changed (`fields`, places aside), the place
 * edits (`places`, placeEdits, written onto the places as stored then), the photo (`avatar`: the
 * picked one's uri, null when the stored photo was removed, undefined when it stays) and the lists it
 * joins and leaves. It `isValid` with a name, and `isDirty` when any of them changed.
 */
export type ContactDraftChanges = Omit<ContactUpdate, 'fields'> & {
  stored: ContactFormFields;
  fields: Partial<Omit<ContactFormFields, 'places'>>;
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
  const seedStored = storedContactFields(seed.draft);
  const { places: placesChange, ...fields } = changedValues(seedStored, stored);
  const places = placesChange ? placeEdits(seedStored.places, stored.places) : [];
  const avatar = avatarUri ?? (seed.avatarFilename !== null && avatarFilename === null ? null : undefined);
  const lists = idsDifference(seed.listIds, listIds);
  return {
    stored,
    fields,
    places,
    avatar,
    lists,
    isValid: !!stored.name,
    isDirty:
      isPresent(fields) ||
      places.length > 0 ||
      avatar !== undefined ||
      lists.added.length > 0 ||
      lists.removed.length > 0,
  };
}
