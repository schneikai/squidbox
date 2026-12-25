import { type ContactDraft, type FillSource, draftWithChanges } from '@/features/contact-detail/contactFields';

// A fill from a screenshot or a profile link: what it was filled from (`source`, for its note), the
// fields it filled, their values before it and what it put in them, and the photo it brought (a fill
// never replaces one, so there was none before it).
export type Fill = {
  source: FillSource;
  fields: (keyof ContactDraft)[];
  before: Partial<ContactDraft>;
  after: Partial<ContactDraft>;
  photoUri: string | null;
};

/**
 * A contact's draft as New contact and Edit contact hold it: the fields as typed, the photo picked
 * (`avatarUri`), the stored photo the draft keeps (`avatarFilename`, null once removed or for a new
 * contact), the lists it is in, the last fill, and the `seed` it started from, which no action
 * changes: what the draft would write is what differs from it (contactDraftChanges).
 */
export type ContactDraftState = {
  draft: ContactDraft;
  avatarUri: string | null;
  avatarFilename: string | null;
  listIds: string[];
  fill: Fill | null;
  seed: { draft: ContactDraft; listIds: string[]; avatarFilename: string | null };
};

type FieldsFor = (draft: ContactDraft) => Partial<ContactDraft>;

export type ContactDraftAction =
  | { type: 'set'; field: keyof ContactDraft; value: ContactDraft[keyof ContactDraft] }
  // A photo picked or removed. It leaves the fill: Undo takes back the fill's photo only while it is
  // still the one shown.
  | { type: 'avatar'; uri: string | null }
  // Remove photo: neither a picked photo nor the stored one.
  | { type: 'removePhoto' }
  | { type: 'lists'; listIds: string[] }
  // `fieldsFor` gets the draft as it is when the fill lands, not when it was asked for; `photoUri`
  // is taken only while no photo is set.
  | { type: 'fill'; source: FillSource; fieldsFor: FieldsFor; photoUri?: string }
  | { type: 'undoFill' };

const pick = (from: Partial<ContactDraft>, fields: (keyof ContactDraft)[]): Partial<ContactDraft> =>
  Object.fromEntries(fields.map((field) => [field, from[field]]));

/**
 * A contact's draft, its photo, its lists and its last fill. A fill takes the fields it returns over
 * the draft as it is then, and its photo where none is set, and remembers their values from just
 * before it, so an edit made while the profile was read stays where the fill didn't go, a photo
 * picked meanwhile stays, and Undo brings it back where it did. Undo takes back only the fields still
 * as filled, and the photo only while it is still the fill's.
 */
export default function contactDraftReducer(state: ContactDraftState, action: ContactDraftAction): ContactDraftState {
  switch (action.type) {
    case 'set':
      return { ...state, draft: { ...state.draft, [action.field]: action.value } };
    case 'avatar':
      return { ...state, avatarUri: action.uri };
    case 'removePhoto':
      return { ...state, avatarUri: null, avatarFilename: null };
    case 'lists':
      return { ...state, listIds: action.listIds };
    case 'fill': {
      const after = action.fieldsFor(state.draft);
      const fields = Object.keys(after) as (keyof ContactDraft)[];
      const photoUri = action.photoUri && state.avatarUri === null ? action.photoUri : null;
      return {
        ...state,
        draft: { ...state.draft, ...after },
        avatarUri: photoUri ?? state.avatarUri,
        fill: {
          source: action.source,
          fields,
          before: pick(state.draft, fields),
          after,
          photoUri,
        },
      };
    }
    case 'undoFill': {
      const { fill } = state;
      if (!fill) return state;
      return {
        ...state,
        draft: draftWithChanges(state.draft, fill.fields, fill.after, fill.before),
        avatarUri: fill.photoUri && state.avatarUri === fill.photoUri ? null : state.avatarUri,
        fill: null,
      };
    }
  }
}
