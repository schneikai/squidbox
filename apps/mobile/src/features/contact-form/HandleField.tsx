import { CONTACT_LIMITS } from '@squidbox/shared';

import LabelledInputRow from './LabelledInputRow';
import RowMark from './RowMark';

import type { TextInputProps } from '@/components/TextInput';
import DuplicateDot from '@/features/contact-detail/DuplicateDot';
import FillMark from '@/features/contact-detail/FillMark';
import type { HandleFormField } from '@/features/contact-detail/contactFields';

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
};

/**
 * One of a contact's handles (or its phone number, or the name) as a row of a contact form's card:
 * the label on the left, the text on the right. `field` is the contact field it edits (xHandle, …,
 * phoneNumber, name): a handle takes no automatic capitals or corrections, the phone number the
 * phone pad. `isFilled` marks a value filled in for the user with the sparkle (FillMark);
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
}: HandleFieldProps) {
  const isPhone = field === 'phoneNumber';
  const isName = field === 'name';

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
    </LabelledInputRow>
  );
}
