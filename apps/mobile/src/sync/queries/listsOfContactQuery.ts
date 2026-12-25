import { and, asc, eq, getTableColumns, isNull, sql } from 'drizzle-orm';

import * as schema from '@/sync/db/schema';
import type { SyncDb } from '@/sync/db/types';

const l = schema.contactLists;
const m = schema.contactListMembers;

/** The lists `contactId` is in, by name. */
export default function listsOfContactQuery(db: SyncDb, contactId: string) {
  return db
    .selectDistinct(getTableColumns(l))
    .from(l)
    .innerJoin(m, and(eq(m.listId, l.id), eq(m.contactId, contactId), isNull(m.deletedAt)))
    .where(isNull(l.deletedAt))
    .orderBy(asc(sql`${l.name} collate nocase`), asc(l.id));
}
