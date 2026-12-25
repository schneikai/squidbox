import { CONTACT_LIMITS, type ContactPlace, formatPlace, placeParts } from '@squidbox/shared';

import FillMark from './FillMark';
import IconRowsCard from './IconRowsCard';

/**
 * A contact's places as a card: each place one row, its most specific part (the city, else the
 * state, else the country) over the parts around it ("State, Country"), opening it with
 * `onEdit(index)`; "Add location" at the card's end calls `onAdd()` until it holds
 * CONTACT_LIMITS.places. Without `onEdit` the rows don't open and have no chevron, and without
 * `onAdd` there is no add row: the contact's page shows its places read-only, the same rows its form
 * edits. `filledIndex` is a place filled in for the user, marked with the sparkle (FillMark). The
 * places are edited in a step of the form (PlaceEditor).
 */
type PlacesFieldProps = {
  places: readonly (ContactPlace | string)[];
  onEdit?: (index: number) => void;
  onAdd?: () => void;
  filledIndex?: number;
};

export default function PlacesField({ places, onEdit, onAdd, filledIndex }: PlacesFieldProps) {
  return (
    <IconRowsCard
      icon="map-pin"
      twoLine
      rows={places.map((stored, index) => {
        const place = placeParts(stored);
        return {
          // The index is the place: a place has no id.
          key: String(index),
          title: place.city || place.state || place.country,
          detail: [place.city && place.state, (place.city || place.state) && place.country].filter(Boolean).join(', '),
          onPress: onEdit && (() => onEdit(index)),
          accessibilityLabel: formatPlace(place),
          accessibilityHint: onEdit ? 'Edits the location' : undefined,
          trailing: onEdit ? 'chevron' : null,
          mark: index === filledIndex ? <FillMark /> : undefined,
        };
      })}
      addLabel={onAdd && places.length < CONTACT_LIMITS.places ? 'Add location' : undefined}
      onAdd={onAdd}
    />
  );
}
