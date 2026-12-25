import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

import { makeContactRecord } from './helpers/factory';
import { makeTestDb } from './helpers/testDb';
import * as lists from '../src/sync/contactListsRepository';
import * as contacts from '../src/sync/contactsRepository';
import * as schema from '../src/sync/db/schema';
import type { SyncDb } from '../src/sync/db/types';
import { contactLinks, contactListMembers } from '../src/sync/membershipRepository';

describe('contactsRepository', () => {
  let db: SyncDb;
  let n: number;
  const newId = () => `edge-${++n}`;
  const PHOTO = { targetType: 'asset', targetId: 'photo-1' };
  const NO_LISTS = { added: [], removed: [] };

  beforeEach(async () => {
    vi.spyOn(Date, 'now').mockReturnValue(5_000); // every write in one millisecond, as on a fast phone
    db = makeTestDb();
    n = 0;
    await contacts.create(db, makeContactRecord({ id: 'maya', name: 'Maya' }));
    for (const id of ['hikes', 'climbs'])
      await lists.create(db, { id, name: id, notes: null, createdAt: 1, updatedAt: 1, deletedAt: null });
  });

  afterEach(() => vi.restoreAllMocks());

  const live = async () => [
    ...(await db.select().from(schema.contactListMembers))
      .filter((e) => e.deletedAt === null)
      .map((e) => `list ${e.listId}`),
    ...(await db.select().from(schema.contactLinks))
      .filter((e) => e.deletedAt === null)
      .map((e) => `${e.targetType} ${e.targetId}`),
  ];

  it('restoring a deleted contact puts it back in its lists and on its photos', async () => {
    await contactListMembers.add(db, { listId: 'hikes' }, ['maya'], newId);
    await contactLinks.add(db, PHOTO, ['maya'], newId);

    await contacts.deleteContact(db, 'maya');
    expect(await live()).toEqual([]);
    await contacts.restore(db, 'maya');

    expect(await live()).toEqual(['list hikes', 'asset photo-1']);
    expect((await db.select().from(schema.contacts))[0]!.deletedAt).toBeNull();
  });

  it('restoring brings back only what the deletion took, and no list deleted since', async () => {
    await contactListMembers.add(db, { listId: 'hikes' }, ['maya'], newId);
    await contactListMembers.add(db, { listId: 'climbs' }, ['maya'], newId);
    await contactLinks.add(db, PHOTO, ['maya'], newId);
    await contactLinks.remove(db, PHOTO, ['maya']); // untagged before the delete

    await contacts.deleteContact(db, 'maya');
    await lists.remove(db, ['climbs']);
    await contacts.restore(db, 'maya');

    expect(await live()).toEqual(['list hikes']);
  });

  it('an edit commits the changed field with the lists the contact joins and leaves', async () => {
    await contactListMembers.add(db, { listId: 'hikes' }, ['maya'], newId);

    const replaced = await contacts.edit(
      db,
      'maya',
      { fields: { instagramHandle: '@maya.out' }, lists: { added: ['climbs'], removed: ['hikes'] } },
      newId,
    );

    expect(replaced).toBeNull();
    expect(await live()).toEqual(['list climbs']);
    expect((await db.select().from(schema.contacts))[0]).toMatchObject({ name: 'Maya', instagramHandle: '@maya.out' });
  });

  it("an edit's place edits land on the places as stored then, keeping one added meanwhile", async () => {
    const squamish = { city: 'Squamish', state: 'British Columbia', country: 'Canada' };
    const lisbon = { city: 'Lisbon', state: '', country: 'Portugal' };
    const whistler = { city: 'Whistler', state: '', country: '' };
    await contacts.update(db, 'maya', { places: [squamish, lisbon] }); // Lisbon from another device

    await contacts.edit(db, 'maya', { fields: {}, places: [{ from: squamish, to: whistler }], lists: NO_LISTS }, newId);

    expect((await db.select().from(schema.contacts))[0]?.places).toEqual([whistler, lisbon]);
  });

  it('an edit of a deleted contact writes nothing and says it is gone', async () => {
    await contacts.deleteContact(db, 'maya');
    const [before] = await db.select().from(schema.contacts);

    const replaced = await contacts.edit(
      db,
      'maya',
      { fields: { name: 'Maya L.' }, avatarFilename: 'avatar-maya-new.jpg', lists: { added: ['hikes'], removed: [] } },
      newId,
    );

    expect(replaced).toBeUndefined();
    expect((await db.select().from(schema.contacts))[0]).toEqual(before);
    expect(await live()).toEqual([]);
  });
});
