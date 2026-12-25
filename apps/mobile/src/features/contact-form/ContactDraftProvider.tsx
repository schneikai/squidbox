import { type ReactNode, useMemo, useReducer } from 'react';

import ContactDraftContext, { type ContactDraftValue } from './ContactDraftContext';
import contactDraftChanges from './contactDraftChanges';
import contactDraftReducer, { type ContactDraftState } from './contactDraftReducer';

type ContactDraftProviderProps = { initial: ContactDraftState; stepsPath: string; children: ReactNode };

/**
 * A contact's draft, shared by a sheet's steps (the form and its Location, Lists and photo crop
 * steps), New contact's and Edit contact's alike, started from `initial` (initialContactDraftState):
 * the fields as typed (contactDraft), the picked photo's `avatarUri` and the stored one it keeps
 * (`avatarFilename`), the chosen `listIds`, and what it would write (`changes`). `stepsPath` is where
 * the sheet's steps are pushed (`/new-contact`, or `/contact/<id>/edit`).
 *
 * The fill and its Undo (`fillFields`, `fill`, `undoFill`) are New contact's quick adds; Edit contact
 * never dispatches them. They live in the one reducer because a fill lands on the same draft: the last
 * fill from a screenshot or a profile link, which may bring the photo too, applied against the draft
 * as it is when it lands, with each filled field's value from before it so Undo can bring it back:
 * only the fields still as filled and the photo while it is still the fill's, so an edit made since
 * stays (contactDraftReducer).
 */
export default function ContactDraftProvider({ initial, stepsPath, children }: ContactDraftProviderProps) {
  const [state, dispatch] = useReducer(contactDraftReducer, initial);

  // Made once: they only dispatch.
  const actions = useMemo(
    () =>
      ({
        setField: (field, value) => dispatch({ type: 'set', field, value }),
        fillFields: (source, fieldsFor, photoUri) => dispatch({ type: 'fill', source, fieldsFor, photoUri }),
        undoFill: () => dispatch({ type: 'undoFill' }),
        setAvatarUri: (uri) => dispatch({ type: 'avatar', uri }),
        removePhoto: () => dispatch({ type: 'removePhoto' }),
        setListIds: (listIds) => dispatch({ type: 'lists', listIds }),
      }) satisfies Partial<ContactDraftValue>,
    [],
  );

  const value = useMemo<ContactDraftValue>(() => {
    const { draft, fill, avatarUri, avatarFilename, listIds } = state;
    return {
      ...actions,
      stepsPath,
      draft,
      fill,
      avatarUri,
      avatarFilename,
      listIds,
      changes: contactDraftChanges(state),
    };
  }, [actions, state, stepsPath]);

  return <ContactDraftContext.Provider value={value}>{children}</ContactDraftContext.Provider>;
}
