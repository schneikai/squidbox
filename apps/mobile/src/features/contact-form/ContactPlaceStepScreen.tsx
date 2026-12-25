import { useLocalSearchParams } from 'expo-router';

import useContactDraft from './useContactDraft';

import PlaceEditor from '@/features/contact-detail/PlaceEditor';
import { placeIndex } from '@/features/contact-detail/contactFields';
import placesWith from '@/utils/contacts/placesWith';

// A contact sheet's place step (`?index=`, or none for a new one), pushed inside New contact or Edit
// contact: Add or Save puts the place in the draft, Remove place takes it out.
export default function ContactPlaceStepScreen() {
  const { index: indexParam } = useLocalSearchParams<{ index?: string }>();
  const { draft, setField } = useContactDraft();
  const index = placeIndex(indexParam);

  return (
    <PlaceEditor
      place={index === null ? null : draft.places[index]}
      onSave={(place) => setField('places', placesWith(draft.places, index, place))}
      onRemove={() => setField('places', placesWith(draft.places, index, null))}
    />
  );
}
