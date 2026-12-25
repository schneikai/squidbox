import { describe, expect, it } from 'vitest';

import { makeContactRecord } from './helpers/factory';
import contactDraftChanges from '../src/features/contact-form/contactDraftChanges';
import contactDraftReducer, { type ContactDraftAction } from '../src/features/contact-form/contactDraftReducer';
import initialContactDraftState from '../src/features/contact-form/initialContactDraftState';

const MAYA = makeContactRecord({
  id: 'maya',
  name: 'Maya Lindqvist',
  instagramHandle: '@maya',
  avatarFilename: 'avatar-maya-a.jpg',
});

// What Edit contact of Maya (in Hikes) would write after `actions`.
const edited = (...actions: ContactDraftAction[]) =>
  contactDraftChanges(actions.reduce(contactDraftReducer, initialContactDraftState(MAYA, ['hikes'])));

describe('contactDraftChanges', () => {
  it('a draft seeded from a contact and left as it was is not dirty', () => {
    expect(edited()).toMatchObject({ fields: {}, avatar: undefined, isValid: true, isDirty: false });
  });

  it('a changed handle gives only that field, as stored', () => {
    expect(edited({ type: 'set', field: 'xHandle', value: 'x.com/maya_l' })).toMatchObject({
      fields: { xHandle: '@maya_l' },
      isDirty: true,
    });
  });

  it('changed places give the place edits, not the whole places', () => {
    const whistler = { city: 'Whistler', state: '', country: '' };
    expect(edited({ type: 'set', field: 'places', value: [whistler] })).toMatchObject({
      fields: {},
      places: [{ from: null, to: whistler }],
      isDirty: true,
    });
  });

  it('an emptied name is invalid', () => {
    expect(edited({ type: 'set', field: 'name', value: '  ' }).isValid).toBe(false);
  });

  it('lists picked and dropped give the lists it joins and leaves', () => {
    expect(edited({ type: 'lists', listIds: ['climbs'] })).toMatchObject({
      lists: { added: ['climbs'], removed: ['hikes'] },
      isDirty: true,
    });
  });

  it('a picked photo gives its uri, and Remove photo of the stored one gives null', () => {
    expect(edited({ type: 'avatar', uri: 'file:///picked.jpg' }).avatar).toBe('file:///picked.jpg');
    expect(edited({ type: 'removePhoto' })).toMatchObject({ avatar: null, isDirty: true });
  });

  it('a new contact with a typed name is dirty and valid', () => {
    const changes = contactDraftChanges(
      contactDraftReducer(initialContactDraftState(), { type: 'set', field: 'name', value: 'Sam Ridge' }),
    );
    expect(changes).toMatchObject({ stored: { name: 'Sam Ridge' }, isValid: true, isDirty: true });
  });
});
