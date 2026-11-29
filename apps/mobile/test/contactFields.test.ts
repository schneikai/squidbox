import { describe, it, expect } from 'vitest';

import { makeContactRecord } from './helpers/factory';
import { contactDraft, storedContactFields } from '../src/features/contact-detail/contactFields';

describe('contact form fields', () => {
  it('stores each handle the one way: a single @, a profile link as its handle, another link as typed', () => {
    const stored = storedContactFields({
      ...contactDraft(),
      xHandle: ' MayaL ',
      blueskyHandle: 'https://x.com/MayaL',
      onlyFansHandle: 'https://onlyfans.com/TheoHikes0/',
      jffHandle: '  ',
    });
    expect(stored).toMatchObject({
      xHandle: '@MayaL',
      blueskyHandle: 'https://x.com/MayaL',
      onlyFansHandle: '@TheoHikes0',
      jffHandle: null,
      instagramHandle: null,
    });
  });

  it('opening a contact shows its handles as stored', () => {
    for (const xHandle of ['mayal', '@MayaL', 'x.com/MayaL']) {
      expect(contactDraft(makeContactRecord({ xHandle })).xHandle).toBe(xHandle);
    }
  });
});
