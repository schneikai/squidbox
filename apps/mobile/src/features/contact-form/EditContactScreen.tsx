import { useLocalSearchParams, useNavigation } from 'expo-router';
import { type NavigationProp, type ParamListBase, StackActions } from 'expo-router/react-navigation';

import ContactForm from './ContactForm';
import EditedContactContext from './EditedContactContext';
import useContactDraft from './useContactDraft';

import EditSheet from '@/components/EditSheet';
import useCloseWhenGone from '@/hooks/useCloseWhenGone';
import useEditSheet from '@/hooks/useEditSheet';
import useRequiredContext from '@/hooks/useRequiredContext';
import confirmDeleteContactAsync from '@/providers/contacts/confirmDeleteContactAsync';
import useContacts from '@/providers/contacts/useContacts';

// A contact's page in a stack: the main app's (`(main)/contact/[contactId]/index`) or a sheet's copy.
const CONTACT_PAGE = /(^|\/)contact\/\[contactId\]\/index$/;

/**
 * Edit contact: the contact's form (ContactForm) as a draft, × and Save, Delete contact at its end.
 * Save writes only what changed, in one write (updateContact), and goes back to the page. A contact
 * deleted on another device while it is open closes it without asking about the changes: the page
 * under it then says so. Its own Delete leaves the page under it too, so nothing says it is gone.
 */
export default function EditContactScreen() {
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  const { contactId: id } = useLocalSearchParams<{ contactId: string }>();
  const { contact } = useRequiredContext(EditedContactContext, 'EditContactScreen needs EditContactLayout above it');
  const { changes } = useContactDraft();
  const { updateContact, setContactDeleted } = useContacts();
  const { sheetProps, finish, leave } = useEditSheet({
    isValid: changes.isValid,
    isDirty: changes.isDirty,
    save: () => updateContact(id, { fields: changes.fields, avatar: changes.avatar, lists: changes.lists }),
    syncsItself: true,
  });
  // Gone from elsewhere. Not while its own Delete is writing: that leaves on its own.
  useCloseWhenGone(sheetProps.isSaving ? undefined : contact, undefined, leave);

  async function handleDelete() {
    if (!contact || !(await confirmDeleteContactAsync(contact))) return;
    finish(async () => {
      await setContactDeleted(id);
      return () => closeWithPage(navigation, id);
    }, "Couldn't delete the contact");
  }

  return (
    <EditSheet
      {...sheetProps}
      title="Edit contact"
      testID="edit-contact-sheet"
      actions={[{ label: 'Delete contact', colorPalette: 'danger', onPress: handleDelete }]}
    >
      <ContactForm stepsPath={`/contact/${id}/edit`} />
    </EditSheet>
  );
}

// Closes Edit contact and, when the route right under it is this contact's page, the page too, in
// one pop of the stack that holds them both (the root's, or the sheet's it is pushed in), so the
// page never comes back to say the contact is gone. Opened some other way (a deep link), it goes back.
function closeWithPage(navigation: NavigationProp<ParamListBase>, id: string) {
  const parent = navigation.getParent();
  const parentState = parent?.getState();
  const own = navigation.getState()?.key;
  const index = parentState?.routes.findIndex((route) => route.state?.key === own) ?? -1;
  const below = parentState?.routes[index - 1];
  const isPage =
    index > 0 && !!below && CONTACT_PAGE.test(below.name) && (below.params as { contactId?: string })?.contactId === id;
  if (parent && parentState && isPage) parent.dispatch({ ...StackActions.pop(2), target: parentState.key });
  else navigation.goBack();
}
