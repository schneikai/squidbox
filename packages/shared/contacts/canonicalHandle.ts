import { CONTACT_HANDLE_BY_FIELD, type ContactHandleField } from '../collections/contact';
import { parseHandle } from './parseHandle';

/**
 * A handle's text in `field` written the one way a contact stores it: the handle, with a single `@`
 * where the network writes one (`isAtHandle`), for a handle typed in any spelling or a profile link of
 * that network ('maya', '@@maya', 'https://onlyfans.com/maya/' and 'onlyfans.com/maya' are all
 * '@maya' in the OnlyFans field); anything else trimmed and as typed: a link that names no profile of
 * the field, or a text that is no handle the network takes (`linktr.ee/maya`, `Maya L`); '' for
 * nothing (parseHandle).
 */
export function canonicalHandle(text: string, field: ContactHandleField): string {
  const parsed = parseHandle(text, field);
  if (parsed.kind === 'empty') return '';
  const network = CONTACT_HANDLE_BY_FIELD[field];
  if (parsed.handle === null || !network.handleSegment.test(parsed.handle)) return text.trim();
  return network.isAtHandle ? `@${parsed.handle}` : parsed.handle;
}
