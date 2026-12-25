import { router } from 'expo-router';
import { StyleSheet } from 'react-native';

import useContactDraft from './useContactDraft';

import ScreenSectionHeader from '@/components/ScreenSectionHeader';
import ContactAvatarPicker from '@/features/contact-detail/ContactAvatarPicker';
import HandleField from '@/features/contact-detail/HandleField';
import HandleFieldsCard from '@/features/contact-detail/HandleFieldsCard';
import ListsField from '@/features/contact-detail/ListsField';
import NotesField from '@/features/contact-detail/NotesField';
import PlacesField from '@/features/contact-detail/PlacesField';
import type { HandleFormField } from '@/features/contact-detail/contactFields';
import useContactListRows from '@/features/contact-list/useContactListRows';
import { space } from '@/styles/designTokens';

/**
 * A contact's form, New contact's and Edit contact's, on the draft around it (useContactDraft): the
 * photo, the name with the handles and phone, a note, places, and the lists it is in. A place, the
 * lists and the photo's crop are steps pushed inside the sheet, at `stepsPath` (`/new-contact`, or
 * `/contact/<id>/edit`): `place?index=`, `lists` and `crop-photo`. The fields a fill filled carry its
 * mark (only New contact fills), and `isDuplicate(field)` marks one another contact has too.
 */
type ContactFormProps = {
  stepsPath: string;
  isDuplicate?: (field: HandleFormField | 'name') => boolean;
};

export default function ContactForm({ stepsPath, isDuplicate }: ContactFormProps) {
  const { draft, setField, avatarUri, setAvatarUri, avatarFilename, removePhoto, listIds, setListIds, fill } =
    useContactDraft();
  const lists = useContactListRows({ withMembers: false });
  const selectedLists = (lists ?? []).filter((list) => listIds.includes(list.id));

  function fieldProps(field: HandleFormField | 'name') {
    return { isFilled: !!fill?.fields.includes(field), isDuplicate: !!isDuplicate?.(field) };
  }

  return (
    <>
      <ContactAvatarPicker
        contact={{ name: draft.name, avatarFilename }}
        uri={avatarUri}
        cropPath={`${stepsPath}/crop-photo`}
        onPick={setAvatarUri}
        onRemove={removePhoto}
        style={styles.photo}
      />

      <HandleFieldsCard draft={draft} onChange={setField} fieldProps={fieldProps}>
        <HandleField
          field="name"
          label="Name"
          value={draft.name}
          onChangeText={(text) => setField('name', text)}
          placeholder="Name"
          {...fieldProps('name')}
        />
      </HandleFieldsCard>

      <ScreenSectionHeader title="Notes" />
      <NotesField value={draft.notes} onChangeText={(text) => setField('notes', text)} />

      <ScreenSectionHeader title="Locations" />
      <PlacesField
        places={draft.places}
        onEdit={(index) => router.navigate({ pathname: `${stepsPath}/place`, params: { index } })}
        onAdd={() => router.navigate(`${stepsPath}/place`)}
        // A fill puts the place it read first.
        filledIndex={fill?.fields.includes('places') ? 0 : undefined}
      />

      <ScreenSectionHeader title="Lists" />
      <ListsField
        lists={selectedLists}
        onRemove={(list) => setListIds(listIds.filter((id) => id !== list.id))}
        onAdd={() => router.navigate(`${stepsPath}/lists`)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  // More room above the photo than the sheet's gap, so the quick adds read as their own group.
  photo: {
    marginTop: space.sm,
  },
});
