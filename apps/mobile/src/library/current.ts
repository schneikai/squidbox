import { libraryPaths, type LibraryPaths } from './libraryPaths';
import noLibraryOpenError from './noLibraryOpenError';
import { getRegistry, type Library } from './registry';

import { getDb, openAppDb, setOpenDb } from '@/sync/db/client';
import { retryFailures } from '@/sync/outbox';
import { getOwner, setOwner } from '@/sync/status';
import { sweepPurgedFiles } from '@/sync/sweepPurgedFiles';
import webFileUrls from '@/utils/assets/webFileUrls';

export interface OpenLibrary extends LibraryPaths {
  id: string;
}

// The one open library (the only code that sets the database behind getDb()): its paths, whether it
// is a device library (the only kind sweepOpenLibrary sweeps), and what its close aborts
// (libraryClosedSignal: what runs for it stops, a device library's sweeps and overlay runs).
let open: { library: OpenLibrary; isDeviceLibrary: boolean; closing: AbortController } | null = null;
// The sweeps sweepOpenLibrary started that haven't ended, from the moment it was called.
const sweeping = new Set<Promise<void>>();

export async function openLibrary(library: Library): Promise<void> {
  if (open) throw new Error(`Library ${open.library.id} is still open`);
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
  open = {
    library: { id: library.id, ...paths },
    isDeviceLibrary: library.owner.kind === 'device',
    closing: new AbortController(),
  };
  sweepOpenLibrary();
}

/**
 * Removes the files of the open library's confirmed purges (§7a), without holding up its caller; a
 * failure is logged. Only a device library sweeps here (at its open and after a purge): an account
 * library sweeps at the end of its sync runs only, inside the sync queue, so a full resync never
 * interleaves with a sweep, and its purges wait for the server anyway.
 */
export function sweepOpenLibrary(): void {
  if (!open?.isDeviceLibrary) return;
  const db = getDb();
  const { signal } = open.closing;
  const paths = open.library;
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
// URLs belong to the library too, and what runs behind the progress overlay stops.
export async function closeLibrary(): Promise<void> {
  if (!open) return;
  const db = getDb();
  open.closing.abort();
  open = null;
  setOpenDb(null);
  webFileUrls.clear();
  await db.close();
}

export function openLibraryId(): string | null {
  return open?.library.id ?? null;
}

// The open library's entry in the list, or null while none is open.
export function openLibraryEntry(): Library | null {
  if (!open) return null;
  const { id } = open.library;
  return getRegistry().libraries.find((library) => library.id === id) ?? null;
}

export function getLibrary(): OpenLibrary {
  if (!open) throw noLibraryOpenError();
  return open.library;
}

// Aborted when the open library closes (a switch, a sign-out): what runs for it follows it.
export function libraryClosedSignal(): AbortSignal {
  if (!open) throw noLibraryOpenError();
  return open.closing.signal;
}
