import type { ContactPlace } from '@squidbox/shared';

import storedPlace from '@/utils/contacts/storedPlace';

/** One place edit of a contact's draft: `from` (null for a new place) taken to `to` (null to take it out). */
export type PlaceEdit = { from: ContactPlace | null; to: ContactPlace | null };

/**
 * The place edits that turn a draft's `seed` places into its `draft` ones, matched by value: each
 * place of the seed the draft no longer holds is taken, in order, to the next place the draft added
 * (an edit), or out once none is left; the draft's places left over are new. Replayed onto the
 * places as stored when the draft is written (placesChanged), they keep a change made meanwhile.
 */
export default function placeEdits(seed: readonly ContactPlace[], draft: readonly ContactPlace[]): PlaceEdit[] {
  const key = (place: ContactPlace) => JSON.stringify(storedPlace(place));
  const unmatched = (from: readonly ContactPlace[], to: readonly ContactPlace[]) => {
    const left = to.map(key);
    return from.filter((place) => {
      const index = left.indexOf(key(place));
      if (index === -1) return true;
      left.splice(index, 1);
      return false;
    });
  };
  const removed = unmatched(seed, draft);
  const added = unmatched(draft, seed);
  return Array.from({ length: Math.max(removed.length, added.length) }, (_, i) => ({
    from: removed[i] ?? null,
    to: added[i] ?? null,
  }));
}
