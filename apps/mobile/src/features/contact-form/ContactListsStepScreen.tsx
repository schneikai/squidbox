import { useNavigation } from 'expo-router';

import useContactDraft from './useContactDraft';

import EditSheetHeader from '@/components/EditSheetHeader';
import ModalSheet from '@/components/ModalSheet';
import ContactListPicker from '@/features/contact-list-picker/ContactListPicker';

// A contact sheet's Lists step, pushed inside New contact or Edit contact: the lists the contact is
// to be in, kept in the draft.
export default function ContactListsStepScreen() {
  const navigation = useNavigation();
  const { listIds, setListIds } = useContactDraft();

  return (
    <ModalSheet>
      <EditSheetHeader
        title="Lists"
        confirmLabel="Done"
        canConfirm
        onCancel={() => navigation.goBack()}
        onConfirm={() => navigation.goBack()}
      />
      <ContactListPicker selectedIds={listIds} onChange={setListIds} />
    </ModalSheet>
  );
}
