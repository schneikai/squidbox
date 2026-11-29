import { CONTACT_LIMITS, type ContactHandleField, canonicalHandle } from '@squidbox/shared';

/**
 * A handle typed in `field` as a contact stores it: written the one way (canonicalHandle: `@maya` for
 * a handle or its profile link), cut at CONTACT_LIMITS.handle; null when nothing is left.
 */
export default function storedHandle(typed: string, field: ContactHandleField): string | null {
  return canonicalHandle(typed, field).slice(0, CONTACT_LIMITS.handle) || null;
}
