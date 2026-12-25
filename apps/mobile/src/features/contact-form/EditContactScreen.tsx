import { useLocalSearchParams, useNavigation } from 'expo-router';
import { Alert } from 'react-native';

import ContactForm from './ContactForm';
import useContactDraft from './useContactDraft';

import EditSheet from '@/components/EditSheet';
import useEditSheet from '@/hooks/useEditSheet';
import popWithRouteBelow from '@/lib/popWithRouteBelow';
import confirmDeleteContactAsync from '@/providers/contacts/confirmDeleteContactAsync';
import useContacts from '@/providers/contacts/useContacts';
import { schema } from '@/sync/db/client';
import { useLiveRecord } from '@/sync/useLiveRecord';
import apiErrorMessage from '@/utils/cloud-api/apiErrorMessage';

/**
 * Edit contact: the contact's form (ContactForm) as a draft, × and Save, Delete contact at its end.
 * Save writes only what changed, in one write (updateContact), and goes back to the page; a photo that
 * couldn't be made is said, and the rest is saved without it, as in New contact. A contact deleted on
 * another device while it is open, or while Save runs, closes it without asking about the changes:
 * the page under it then says so. Its own Delete closes the page under it too, in one pop (popWithRouteBelow),
 * so the page never comes back to say the contact is gone; opened some other way (a deep link), it
 * goes back.
 */
export default function EditContactScreen() {
  const navigation = useNavigation();
  const { contactId: id } = useLocalSearchParams<{ contactId: string }>();
  const contact = useLiveRecord(schema.contacts, id);
  const { changes } = useContactDraft();
  const { updateContact, setContactDeleted } = useContacts();
  const { sheetProps, finish } = useEditSheet({
    isValid: changes.isValid,
    isDirty: changes.isDirty,
    save,
    syncsItself: true,
    isGone: contact === null,
  });

  async function save() {
    const { fields, places, avatar, lists } = changes;
    const { avatarError } = await updateContact(id, { fields, places, avatar, lists });
    if (avatarError) Alert.alert("Couldn't add the photo", apiErrorMessage(avatarError));
  }

  async function handleDelete() {
    if (!contact || !(await confirmDeleteContactAsync(contact))) return;
    finish(async () => {
      await setContactDeleted(id);
      return popWithRouteBelow(navigation, isPageOf(id));
    }, "Couldn't delete the contact");
  }

  return (
    <EditSheet
      {...sheetProps}
      title="Edit contact"
      testID="edit-contact-sheet"
      actions={[{ label: 'Delete contact', colorPalette: 'danger', onPress: handleDelete }]}
    >
      <ContactForm />
    </EditSheet>
  );
}

// The contact's page with this id, in the main app's stack (`(main)/contact/[contactId]/index`) or a
// sheet's copy (`contact/[contactId]/index`).
function isPageOf(id: string) {
  const page = 'contact/[contactId]/index';
  return (route: { name: string; params?: object }) =>
    (route.name === page || route.name.endsWith(`/${page}`)) &&
    (route.params as { contactId?: string } | undefined)?.contactId === id;
}
