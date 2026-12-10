import { libraryPaths, type LibraryPaths } from './libraryPaths';
import { getRegistry, type Library } from './registry';

import { getDb, openAppDb, setOpenDb } from '@/sync/db/client';
import { retryFailures } from '@/sync/outbox';
import { getOwner, setOwner } from '@/sync/status';
import { sweepPurgedFiles } from '@/sync/sweepPurgedFiles';
import webFileUrls from '@/utils/assets/webFileUrls';

export interface OpenLibrary extends LibraryPaths {
  id: string;
}

// The one open library: the only code that sets the database behind getDb().
let current: OpenLibrary | null = null;
// Aborted when the open library closes (libraryClosedSignal): what runs for it stops, a device
// library's sweeps (sweepOpenLibrary) and a share's downloads.
let closing: AbortController | null = null;
// Whether the open library is a device library, the only kind sweepOpenLibrary sweeps.
let isDeviceLibrary = false;
// The sweeps sweepOpenLibrary started that haven't ended, from the moment it was called.
const sweeping = new Set<Promise<void>>();

const NO_LIBRARY = 'No library is open (see LibraryGate in app/_layout.tsx).';

export async function openLibrary(library: Library): Promise<void> {
  if (current) throw new Error(`Library ${current.id} is still open`);
  const paths = libraryPaths(library.id);
  const db = await openAppDb(paths.dbName);
  try {
    // A new database learns its owner here; an existing one keeps what it recorded itself.
    if (!(await getOwner(db))) await setOwner(db, library.owner);
    // Each open (a launch, a switch) gives the failed pushes another try (sync-design §6).
    await retryFailures(db);
  } catch (error) {
    await db.close().catch(() => {}); // not published yet: closeLibrary wouldn't see it
    throw error;
  }
  setOpenDb(db);
  current = { id: library.id, ...paths };
  closing = new AbortController();
  isDeviceLibrary = library.owner.kind === 'device';
  sweepOpenLibrary();
}

/**
 * Removes the files of the open library's confirmed purges (§7a), without holding up its caller; a
 * failure is logged. Only a device library sweeps here (at its open and after a purge): an account
 * library sweeps at the end of its sync runs only, inside the sync queue, so a full resync never
 * interleaves with a sweep, and its purges wait for the server anyway.
 */
export function sweepOpenLibrary(): void {
  if (!current || !closing || !isDeviceLibrary) return;
  const db = getDb();
  const { signal } = closing;
  const paths = current;
  // The file system needs the native modules the tests lack.
  const sweep: Promise<void> = import('./fs')
    .then(({ purgedFilesRemover }) => sweepPurgedFiles(db, purgedFilesRemover(paths), { signal }))
    .catch((error) => console.warn('Could not remove the files of the purged assets', error))
    .finally(() => sweeping.delete(sweep));
  sweeping.add(sweep);
}

/** Resolves once no sweep sweepOpenLibrary started is running (for tests). */
export async function librarySweepsSettled(): Promise<void> {
  while (sweeping.size > 0) await Promise.all(sweeping);
}

// Closes the open library once the statements queued before have run; everything queued after
// that rejects (driver.ts), so nothing late can write into the next library. The web thumbnail
// URLs belong to the library too, and a share's downloads stop.
export async function closeLibrary(): Promise<void> {
  if (!current) return;
  const db = getDb();
  closing?.abort();
  closing = null;
  isDeviceLibrary = false;
  setOpenDb(null);
  current = null;
  webFileUrls.clear();
  await db.close();
}

export function openLibraryId(): string | null {
  return current?.id ?? null;
}

// The open library's entry in the list, or null while none is open.
export function openLibraryEntry(): Library | null {
  if (!current) return null;
  const id = current.id;
  return getRegistry().libraries.find((library) => library.id === id) ?? null;
}

export function getLibrary(): OpenLibrary {
  if (!current) throw new Error(NO_LIBRARY);
  return current;
}

// Aborted when the open library closes (a switch, a sign-out): what runs for it follows it.
export function libraryClosedSignal(): AbortSignal {
  if (!closing) throw new Error(NO_LIBRARY);
  return closing.signal;
}
