import { createContext } from 'react';

import type { ContactDraftChanges } from './contactDraftChanges';
import type { Fill } from './contactDraftReducer';

import type { ContactDraft, FillSource } from '@/features/contact-detail/contactFields';

type FieldsFor = (draft: ContactDraft) => Partial<ContactDraft>;

export type ContactDraftValue = {
  // Where the sheet's steps are pushed: `place?index=`, `lists` and `crop-photo` under it.
  stepsPath: string;
  draft: ContactDraft;
  setField: <F extends keyof ContactDraft>(field: F, value: ContactDraft[F]) => void;
  // Fills the fields `fieldsFor` returns for the draft as it is then over it, and `photoUri` while no
  // photo is set, and remembers it for Undo.
  fillFields: (source: FillSource, fieldsFor: FieldsFor, photoUri?: string) => void;
  // The last fill: what it was filled from, the fields it filled, and its photo.
  fill: Pick<Fill, 'source' | 'fields' | 'photoUri'> | null;
  undoFill: () => void;
  avatarUri: string | null;
  setAvatarUri: (uri: string | null) => void;
  // The stored photo the draft keeps; null once Remove photo took it out, or for a new contact.
  avatarFilename: string | null;
  removePhoto: () => void;
  listIds: string[];
  setListIds: (listIds: string[]) => void;
  // What the draft would write (contactDraftChanges).
  changes: ContactDraftChanges;
};

const ContactDraftContext = createContext<ContactDraftValue | null>(null);

export default ContactDraftContext;
