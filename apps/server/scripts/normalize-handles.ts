/**
 * Writes an account's contact handles the one way the app stores them, once (canonicalHandle):
 * `maya`, `@@maya` and a profile link `https://onlyfans.com/maya` all become `@maya`. A link that is no
 * profile of its field and a text that is no handle stay as they are, and are listed. Deleted
 * contacts are left out.
 *
 * The changes go through the sync push, so they get new server_seq values and every device pulls
 * them like an edit made on another device. Without --apply nothing is written: it prints the count
 * per field and every handle it would change, before and after; with --backup the account's contacts
 * as JSON (stdout) to keep before applying. `--fields` limits it to some fields (comma-separated).
 *
 * Run from apps/server, with .env pointed at the target backend:
 *   npm run normalize:handles -- me@example.com [--fields onlyFansHandle,jffHandle] [--backup | --apply]
 * On Fly: fly ssh console -C "sh -c 'cd /app/apps/server && npm run normalize:handles:prod -- me@example.com'"
 */
import { and, eq, isNull } from 'drizzle-orm';
import {
  CONTACT_HANDLE_FIELDS,
  CONTACT_LIMITS,
  type ContactHandleField,
  type PushMutation,
  canonicalHandle,
} from '@squidbox/shared';
import { getDb, closeDb } from '../src/db/client.js';
import { contacts } from '../src/db/schema.js';
import { serverCollections } from '../src/sync/collections.js';
import { push } from '../src/sync/push.js';
import { findUserByEmail } from '../src/users.js';

const [email, ...flags] = process.argv.slice(2);
const mode = flags.find((flag) => flag === '--apply' || flag === '--backup');
const fieldsFlag = flags[flags.indexOf('--fields') + 1];
const fields = (
  flags.includes('--fields') ? (fieldsFlag ?? '').split(',') : CONTACT_HANDLE_FIELDS
) as ContactHandleField[];
const known = new Set(['--apply', '--backup', '--fields', ...(flags.includes('--fields') ? [fieldsFlag] : [])]);
if (
  !email ||
  flags.some((flag) => !known.has(flag)) ||
  fields.some((field) => !CONTACT_HANDLE_FIELDS.includes(field))
) {
  throw new Error(
    `Usage: normalize:handles <email> [--fields ${CONTACT_HANDLE_FIELDS.join(',')}] [--backup | --apply]`,
  );
}

const db = getDb();
const user = await findUserByEmail(db, email);
if (!user) throw new Error(`User not found: ${email}`);

// The wire record of a contact, as the push takes it back.
const people = (await db
  .select(serverCollections.contacts!.wireColumns)
  .from(contacts)
  .where(and(eq(contacts.userId, user.id), isNull(contacts.deletedAt)))) as unknown as Array<
  Record<string, any> & { id: string; name: string } & Record<ContactHandleField, string | null>
>;

if (mode === '--backup') {
  process.stdout.write(JSON.stringify(people) + '\n');
  await closeDb();
  process.exit(0);
}

const now = Date.now();
const changes = people.flatMap((contact) => {
  const changed = fields.flatMap((field) => {
    const before = contact[field];
    if (before === null) return [];
    const after = canonicalHandle(before, field).slice(0, CONTACT_LIMITS.handle) || null;
    return after === before ? [] : [{ field, before, after }];
  });
  return changed.length > 0 ? [{ contact, changed }] : [];
});
// The values that stay as typed although they aren't a handle: a link that is no profile, or no handle.
const kept = people.flatMap((contact) =>
  fields.flatMap((field) => {
    const value = contact[field];
    return value !== null && !canonicalHandle(value, field).startsWith('@') ? [{ contact, field, value }] : [];
  }),
);

console.log(`${email}: ${people.length} live contacts, ${changes.length} to change`);
for (const field of fields) {
  const all = changes.flatMap(({ changed }) => changed).filter((change) => change.field === field);
  const links = all.filter(({ before }) => /^(https?:\/\/|www\.)|\//i.test(before)).length;
  const filled = people.filter((contact) => contact[field] !== null).length;
  console.log(`  ${field}: ${filled} filled, ${all.length} to change (${links} links, ${all.length - links} handles)`);
}
console.log(`\nChanges:`);
for (const { contact, changed } of changes) {
  for (const { field, before, after } of changed) console.log(`  ${contact.name} · ${field}: ${before} → ${after}`);
}
console.log(`\n${kept.length} values left as they are (no handle):`);
for (const { contact, field, value } of kept) console.log(`  ${contact.name} · ${field}: ${value}`);

if (mode === '--apply' && changes.length > 0) {
  const mutations: PushMutation[] = changes.map(({ contact, changed }) => ({
    collection: 'contacts',
    record: { ...contact, ...Object.fromEntries(changed.map(({ field, after }) => [field, after])), updatedAt: now },
    fields: Object.fromEntries(changed.map(({ field }) => [field, now])),
  }));
  const results = await push(db, user.id, mutations);
  const notApplied = results.filter((result) => result.status !== 'applied');
  console.log(`\nApplied ${results.length - notApplied.length} of ${results.length} writes`);
  for (const result of notApplied) console.log(JSON.stringify(result));
}
await closeDb();
