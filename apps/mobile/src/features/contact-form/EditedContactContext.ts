import { createContext } from 'react';

import type { ContactRow } from '@/sync/db/schema';

/** The contact Edit contact edits, live (EditContactLayout's one read): null once it is gone. */
export type EditedContactValue = { contact: ContactRow | null };

const EditedContactContext = createContext<EditedContactValue | null>(null);

export default EditedContactContext;
