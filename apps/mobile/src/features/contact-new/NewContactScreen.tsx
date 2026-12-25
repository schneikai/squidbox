import type { ContactHandleField, ContactRecord } from '@squidbox/shared';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { Alert } from 'react-native';

import DuplicatesCard from './DuplicatesCard';
import QuickAddBar from './QuickAddBar';
import duplicateCandidates from './duplicateCandidates';
import findDuplicates from './findDuplicates';

import EditSheet from '@/components/EditSheet';
import { type ContactDraft, contactDraft, storedContactFields } from '@/features/contact-detail/contactFields';
import ContactForm from '@/features/contact-form/ContactForm';
import useContactDraft from '@/features/contact-form/useContactDraft';
import useContactRows from '@/features/contact-list/useContactRows';
import useEditSheet from '@/hooks/useEditSheet';
import useHaptics from '@/hooks/useHaptics';
import useContacts from '@/providers/contacts/useContacts';
import apiErrorMessage from '@/utils/cloud-api/apiErrorMessage';

const EMPTY_DRAFT = contactDraft();

// The New contact sheet: the quick adds, then the contact's form (ContactForm: a place, the lists and
// the photo's crop are steps pushed inside the sheet). Contacts it may duplicate show above the form,
// their shared fields marked. Add saves it and opens it.
export default function NewContactScreen() {
  const haptics = useHaptics();
  const { addContact } = useContacts();
  const { draft, avatarUri, listIds, changes } = useContactDraft();
  const allContacts = useContactRows({ scope: 'all' });
  // Their handles' keys, worked out once per read of the contacts.
  const candidates = useMemo(() => duplicateCandidates(allContacts ?? []), [allContacts]);
  // Rescanned only when the contacts or what the check reads change, not on every keystroke in the notes.
  const { name, xHandle, instagramHandle, blueskyHandle, onlyFansHandle, jffHandle } = draft;
  const { matches, sharedFields } = useMemo(() => {
    const typed: Pick<ContactDraft, 'name' | ContactHandleField> = {
      name,
      xHandle,
      instagramHandle,
      blueskyHandle,
      onlyFansHandle,
      jffHandle,
    };
    return findDuplicates(storedContactFields({ ...EMPTY_DRAFT, ...typed }), candidates);
  }, [candidates, name, xHandle, instagramHandle, blueskyHandle, onlyFansHandle, jffHandle]);
  const { sheetProps, finish, confirmDiscard } = useEditSheet({
    isNew: true,
    isValid: changes.isValid,
    isDirty: changes.isDirty,
    save,
    syncsItself: true,
  });

  async function save() {
    const { contact, avatarError } = await addContact(changes.stored, { avatarUri, listIds });
    // The contact is added either way; a photo that couldn't be made is said, not lost silently.
    if (avatarError) {
      Alert.alert("Couldn't add the photo", apiErrorMessage(avatarError));
    }
    haptics.success();
    return () => router.replace(`/(main)/contact/${contact.id}`);
  }

  // Opening a duplicate leaves the draft, after asking when it has changes.
  async function handleOpenDuplicate(contact: Pick<ContactRecord, 'id'>) {
    if (await confirmDiscard())
      finish(async () => () => router.replace(`/(main)/contact/${contact.id}`), "Couldn't open the contact");
  }

  return (
    <EditSheet {...sheetProps} title="New contact" testID="new-contact-sheet">
      <QuickAddBar />
      {matches.length > 0 && <DuplicatesCard matches={matches} onOpen={handleOpenDuplicate} />}
      <ContactForm stepsPath="/new-contact" isDuplicate={(field) => sharedFields.has(field)} />
    </EditSheet>
  );
}
