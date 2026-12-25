import { type ContactRead, emptyContactRead } from '@squidbox/shared';
import { describe, expect, it } from 'vitest';

import contactDraftReducer, {
  type ContactDraftAction,
  type ContactDraftState,
} from '../src/features/contact-form/contactDraftReducer';
import initialContactDraftState from '../src/features/contact-form/initialContactDraftState';
import filledFrom from '../src/features/contact-new/filledFrom';

const read = (fields: Partial<ContactRead>): ContactRead => ({ ...emptyContactRead(), ...fields });
const run = (actions: ContactDraftAction[], state = initialContactDraftState()): ContactDraftState =>
  actions.reduce(contactDraftReducer, state);
const PHOTO = 'data:image/jpeg;base64,AAAA';
const fill = (fields: Partial<ContactRead>, photoUri?: string): ContactDraftAction => ({
  type: 'fill',
  source: 'link',
  fieldsFor: (draft) => filledFrom(read(fields), draft),
  photoUri,
});

describe('contactDraftReducer', () => {
  it('fills against the draft as it is when the reading lands, so Undo brings back what was typed meanwhile', () => {
    const reading = read({ name: 'Maya Lund', city: 'Squamish', country: 'Canada' });
    // Tapped on an empty draft; the name and a place are typed while the screenshot is read.
    const filled = run([
      { type: 'set', field: 'name', value: 'Maya' },
      { type: 'set', field: 'places', value: [{ city: 'Lisbon', state: '', country: 'Portugal' }] },
      { type: 'fill', source: 'assistant', fieldsFor: (draft) => filledFrom(reading, draft) },
    ]);
    expect(filled.draft.name).toBe('Maya Lund');
    expect(filled.draft.places).toEqual([
      { city: 'Squamish', state: '', country: 'Canada' },
      { city: 'Lisbon', state: '', country: 'Portugal' },
    ]);
    const undone = contactDraftReducer(filled, { type: 'undoFill' });
    expect(undone.draft.name).toBe('Maya');
    expect(undone.draft.places).toEqual([{ city: 'Lisbon', state: '', country: 'Portugal' }]);
  });

  it('takes the X handle back on Undo, with the profile and photo it brought', () => {
    const undone = run([
      { type: 'set', field: 'xHandle', value: '@old' },
      fill({ xHandle: 'mayal', name: 'Maya Lindqvist' }, PHOTO),
      { type: 'undoFill' },
    ]);
    expect(undone.draft).toMatchObject({ xHandle: '@old', name: '' });
    expect(undone.avatarUri).toBeNull();
  });

  it('keeps a photo picked before the fill, and its own photo out', () => {
    const filled = run([{ type: 'avatar', uri: 'file:///picked.jpg' }, fill({ name: 'Maya' }, PHOTO)]);
    expect(filled.avatarUri).toBe('file:///picked.jpg');
    expect(contactDraftReducer(filled, { type: 'undoFill' }).avatarUri).toBe('file:///picked.jpg');
  });

  it('undoes only the fields still as filled', () => {
    const undone = run([
      fill({ name: 'Maya Lindqvist', onlyFansHandle: 'mayal' }),
      { type: 'set', field: 'name', value: 'Maya L.' },
      { type: 'undoFill' },
    ]);
    expect(undone.draft.name).toBe('Maya L.');
    expect(undone.draft.onlyFansHandle).toBe('');
  });

  it('undoes the photo only while it is still the fill’s', () => {
    const undone = run([
      fill({ name: 'Maya' }, PHOTO),
      { type: 'avatar', uri: 'file:///picked.jpg' },
      { type: 'undoFill' },
    ]);
    expect(undone.avatarUri).toBe('file:///picked.jpg');
  });

  it('a fill in a draft keeps its lists, its stored photo and its seed', () => {
    const seeded: ContactDraftState = {
      ...initialContactDraftState(),
      listIds: ['hikes'],
      avatarFilename: 'avatar-c1-a.jpg',
      seed: { draft: initialContactDraftState().draft, listIds: ['hikes'], avatarFilename: 'avatar-c1-a.jpg' },
    };
    const filled = run([fill({ name: 'Maya Lindqvist' }), { type: 'undoFill' }], seeded);
    expect(filled).toMatchObject({ listIds: ['hikes'], avatarFilename: 'avatar-c1-a.jpg', seed: seeded.seed });
  });
});
