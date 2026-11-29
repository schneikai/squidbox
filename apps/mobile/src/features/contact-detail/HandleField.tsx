import { CONTACT_HANDLES, CONTACT_LIMITS, type ContactHandleField, parseHandle } from '@squidbox/shared';

import DuplicateDot from './DuplicateDot';
import FillMark from './FillMark';
import LabelledInputRow from './LabelledInputRow';
import type { HandleFormField } from './contactFields';
import handleLink from './handleLink';
import openContactLinkAsync from './openContactLinkAsync';

import Button from '@/components/Button';
import IconSlotContext from '@/components/IconSlotContext';
import MenuButton from '@/components/MenuButton';
import type { TextInputProps } from '@/components/TextInput';
import MenuOption from '@/components/popup-menu-options/MenuOption';
import RowMark from '@/features/contact-detail/RowMark';
import useCopyText from '@/hooks/useCopyText';

const OPEN_LABELS = Object.fromEntries(
  CONTACT_HANDLES.map(({ field, label }) => [field, `Open on ${label}`]),
) as Record<ContactHandleField, string>;
// The longest text each field takes (the synced schema's limits; a handle as typed or pasted).
const MAX_LENGTHS: Partial<Record<HandleFormField | 'name', number>> = {
  name: CONTACT_LIMITS.name,
  phoneNumber: CONTACT_LIMITS.phoneNumber,
};

export type HandleFieldProps = {
  field: HandleFormField | 'name';
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  onBlur?: TextInputProps['onBlur'];
  placeholder?: string;
  isFilled?: boolean;
  isDuplicate?: boolean;
  isOpenable?: boolean;
};

/**
 * One of a contact's handles (or its phone number) as a row of a card: the label on the left, the
 * text on the right, and while it holds one a 44 pt button at the end: for a handle a ⋯ with Open on
 * the network (openContactLinkAsync), Copy handle (`@maya`, unless it holds a link that is no profile)
 * and Copy link (the profile link of `@maya`, a saved link as it is: handleLink), for the phone number one that opens a WhatsApp chat. `field` is the contact field it edits (xHandle, …, phoneNumber, or the
 * name in the New contact sheet): a handle takes no automatic capitals or corrections, the phone
 * number the phone pad. `isFilled` marks a value filled in for the user with the sparkle (FillMark);
 * `isDuplicate` one another contact has too (an amber dot).
 */
export default function HandleField({
  field,
  label,
  value,
  onChangeText,
  onBlur,
  placeholder,
  isFilled = false,
  isDuplicate = false,
  isOpenable = true,
}: HandleFieldProps) {
  const copy = useCopyText();
  const isPhone = field === 'phoneNumber';
  const isName = field === 'name';
  // The handle's link: none for the phone number, the name, or only `@`s.
  const handleField = isPhone || isName ? null : field;
  const link = handleField && handleLink(handleField, value);
  // The profile's handle, for Copy handle: none for a link that is no profile.
  const handle = handleField && parseHandle(value, handleField).handle;

  return (
    <LabelledInputRow
      label={label}
      endsWithButton
      value={value}
      onChangeText={onChangeText}
      onBlur={onBlur}
      placeholder={placeholder}
      maxLength={MAX_LENGTHS[field] ?? CONTACT_LIMITS.handle}
      autoCapitalize={isName ? 'words' : 'none'}
      keyboardType={isPhone ? 'phone-pad' : 'default'}
      textContentType={isPhone ? 'telephoneNumber' : isName ? 'name' : 'none'}
    >
      {(isDuplicate || isFilled) && (
        <RowMark>
          {isDuplicate && <DuplicateDot accessibilityLabel="Another contact has this too" />}
          {isFilled && <FillMark />}
        </RowMark>
      )}
      {isOpenable && isPhone && !!value.trim() && (
        // A full 44 pt slot, so its icon sits as far in from the card's edge as the rows' text does.
        <IconSlotContext.Provider value>
          <Button
            icon="message-circle"
            onPress={() => openContactLinkAsync('phoneNumber', value)}
            accessibilityLabel="Message on WhatsApp"
          />
        </IconSlotContext.Provider>
      )}
      {isOpenable && handleField && link && (
        <IconSlotContext.Provider value>
          <MenuButton accessibilityLabel={`${label} options`}>
            <MenuOption
              label={OPEN_LABELS[handleField]}
              icon="external-link"
              onPress={() => openContactLinkAsync(handleField, value)}
            />
            {handle && <MenuOption label="Copy handle" icon="mention" onPress={() => copy(`@${handle}`)} />}
            <MenuOption label="Copy link" icon="link" onPress={() => copy(link)} />
          </MenuButton>
        </IconSlotContext.Provider>
      )}
    </LabelledInputRow>
  );
}
