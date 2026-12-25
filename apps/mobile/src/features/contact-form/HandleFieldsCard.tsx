import { canonicalHandle } from '@squidbox/shared';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import HandleField, { type HandleFieldProps } from './HandleField';

import Card from '@/components/Card';
import Divider from '@/components/Divider';
import { type ContactDraft, HANDLE_FIELDS, type HandleFormField } from '@/features/contact-detail/contactFields';

/**
 * A contact form's card of handles and phone number (HANDLE_FIELDS), one HandleField row each, from
 * the `draft` and `onChange(field, text)`. Leaving a handle's row writes it the way it is stored
 * (canonicalHandle: a pasted `onlyfans.com/maya` shows as `@maya`). `children` go first (the
 * form's name); `fieldProps(field)` adds a row's marks (isFilled, isDuplicate).
 */
type HandleFieldsCardProps = {
  draft: Pick<ContactDraft, HandleFormField>;
  onChange: (field: HandleFormField, text: string) => void;
  fieldProps?: (field: HandleFormField) => Pick<HandleFieldProps, 'isFilled' | 'isDuplicate'>;
  children?: ReactNode;
};

export default function HandleFieldsCard({ draft, onChange, fieldProps, children }: HandleFieldsCardProps) {
  return (
    <Card>
      {children}
      {HANDLE_FIELDS.map(({ field, label, placeholder }, index) => (
        <View key={field}>
          {(index > 0 || !!children) && <Divider />}
          <HandleField
            field={field}
            label={label}
            value={draft[field]}
            onChangeText={(text) => onChange(field, text)}
            onBlur={() => {
              const text = draft[field];
              if (field !== 'phoneNumber' && canonicalHandle(text, field) !== text)
                onChange(field, canonicalHandle(text, field));
            }}
            placeholder={placeholder}
            {...fieldProps?.(field)}
          />
        </View>
      ))}
    </Card>
  );
}
