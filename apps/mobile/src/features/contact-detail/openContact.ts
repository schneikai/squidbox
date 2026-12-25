import { router } from 'expo-router';

/**
 * Opens a contact's page (a tapped mention chip, a contact's chip): inside a sheet, pushed inside it,
 * since every sheet holds its own copy (`app/(main,new-post,compare,editor,send,add-contacts)/contact`), so a draft
 * under it stays as it was.
 */
export default function openContact(contactId: string) {
  router.navigate(`/contact/${contactId}`);
}
