import { CONTACT_LIMITS, type ContactPlace, formatPlace } from '@squidbox/shared';
import { Fragment, useState } from 'react';

import SuggestionField from './SuggestionField';

import Card from '@/components/Card';
import Divider from '@/components/Divider';
import EditSheet from '@/components/EditSheet';
import autofillPlace from '@/features/contact-detail/autofillPlace';
import type { CitySuggestion } from '@/features/contact-detail/citySuggestions';
import { EMPTY_PLACE } from '@/features/contact-detail/contactFields';
import usePlaceSuggestions from '@/features/contact-detail/usePlaceSuggestions';
import useEditSheet from '@/hooks/useEditSheet';
import confirmAsync from '@/utils/confirmAsync';
import storedPlace from '@/utils/contacts/storedPlace';

const PARTS: { part: keyof ContactPlace; label: string; placeholder: string }[] = [
  { part: 'city', label: 'City', placeholder: 'City' },
  { part: 'state', label: 'State', placeholder: 'Optional' },
  { part: 'country', label: 'Country', placeholder: 'Country' },
];

/**
 * One place of a contact as a step of its draft (New contact, Edit contact): New location (Add)
 * without a `place`, else Edit location (Save), both on once the place has a part set and, for Save, changed. Its City, State and Country offer
 * what the user's contacts have (usePlaceSuggestions), and a known city or state fills the empty
 * parts it implies (autofillPlace); a city known in several places is offered once per place, and
 * picking one sets its state and country. `onSave(place)` gets it trimmed; Remove location, for one
 * being edited, asks first and calls `onRemove()`. Both change the draft of the contact sheet it is a
 * step of: the sheet asks for no sync.
 */
type PlaceEditorProps = {
  place: ContactPlace | string | null | undefined;
  onSave: (place: ContactPlace) => void;
  onRemove: () => void;
};

export default function PlaceEditor({ place: seed, onSave, onRemove }: PlaceEditorProps) {
  const [initial] = useState(() => (seed ? storedPlace(seed) : null));
  const [draft, setDraft] = useState<ContactPlace>(() => ({ ...EMPTY_PLACE, ...initial }));
  const { cities, suggestions, knownPlaces } = usePlaceSuggestions();
  const place = storedPlace(draft);
  const { sheetProps, finish } = useEditSheet({
    isNew: !initial,
    isValid: !!place,
    isDirty: JSON.stringify(place) !== JSON.stringify(initial),
    save: async () => {
      if (place) onSave(place);
    },
    syncsItself: true,
  });

  function setPart(part: keyof ContactPlace, text: string) {
    setDraft((current) => autofillPlace({ ...current, [part]: text }, part, knownPlaces));
  }

  // A city picked as one of its places is that place: its state and country replace what the fields
  // hold, so picking another of its places switches to it.
  function pickCity({ text, place: picked }: CitySuggestion) {
    if (!picked) return setPart('city', text);
    setDraft({ city: text, state: picked.state, country: picked.country });
  }

  async function handleRemove() {
    if (!initial) return;
    const isConfirmed = await confirmAsync({
      title: `Remove ${formatPlace(initial)}?`,
      action: 'Remove',
      destructive: true,
    });
    if (isConfirmed) await finish(async () => onRemove(), "Couldn't remove the location");
  }

  return (
    <EditSheet
      {...sheetProps}
      title={initial ? 'Edit location' : 'New location'}
      actions={initial ? [{ label: 'Remove location', colorPalette: 'danger', onPress: handleRemove }] : []}
    >
      <Card>
        {PARTS.map(({ part, label, placeholder }, index) => (
          <Fragment key={part}>
            {index > 0 && <Divider />}
            {part === 'city' ? (
              <SuggestionField
                label={label}
                value={draft.city}
                onChangeText={(text) => setPart('city', text)}
                suggestions={cities}
                onPick={pickCity}
                placeholder={placeholder}
                maxLength={CONTACT_LIMITS.place}
                autoCapitalize="words"
                autoFocus={!initial}
              />
            ) : (
              <SuggestionField
                label={label}
                value={draft[part]}
                onChangeText={(text) => setPart(part, text)}
                suggestions={suggestions[part].map((text) => ({ text }))}
                placeholder={placeholder}
                maxLength={CONTACT_LIMITS.place}
                autoCapitalize="words"
              />
            )}
          </Fragment>
        ))}
      </Card>
    </EditSheet>
  );
}
