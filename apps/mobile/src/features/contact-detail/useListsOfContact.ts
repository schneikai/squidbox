import { schema } from '@/sync/db/client';
import listsOfContactQuery from '@/sync/queries/listsOfContactQuery';
import { useLiveQuery } from '@/sync/useLiveQuery';

/** The lists `contactId` is in, by name, live; undefined while reading. */
export default function useListsOfContact(contactId: string) {
  return useLiveQuery(
    (db) => listsOfContactQuery(db, contactId),
    [schema.contactLists, schema.contactListMembers],
    [contactId],
  );
}
