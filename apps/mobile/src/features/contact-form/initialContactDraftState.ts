import type { ContactRecord } from '@squidbox/shared';

import type { ContactDraftState } from './contactDraftReducer';

import { contactDraft } from '@/features/contact-detail/contactFields';

/**
 * A contact's draft as it starts: from the stored `contact` and the lists it is in (Edit contact),
 * or, with no arguments, New contact's before anything is typed.
 */
export default function initialContactDraftState(
  contact?: Partial<ContactRecord>,
  listIds: string[] = [],
): ContactDraftState {
  const draft = contactDraft(contact);
  const avatarFilename = contact?.avatarFilename ?? null;
  return { draft, avatarUri: null, avatarFilename, listIds, fill: null, seed: { draft, listIds, avatarFilename } };
}
