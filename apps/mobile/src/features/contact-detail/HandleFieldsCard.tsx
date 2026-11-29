import { canonicalHandle } from '@squidbox/shared';
import type { ReactNode } from 'react';
import { type StyleProp, View, type ViewStyle } from 'react-native';

import HandleField, { type HandleFieldProps } from './HandleField';
import { type ContactDraft, HANDLE_FIELDS, type HandleFormField } from './contactFields';

import Card from '@/components/Card';
import Divider from '@/components/Divider';

/**
 * A contact form's card of handles and phone number (HANDLE_FIELDS), one HandleField row each, from
 * the `draft` and `onChange(field, text)`. Leaving a handle's row writes it the way it is stored
 * (canonicalHandle: a pasted `onlyfans.com/maya` shows as `@maya`). `children` go first (the New contact sheet's name);
 * `fieldProps(field)` adds a row's marks (isFilled, isDuplicate); `isOpenable` the open buttons.
 */
type HandleFieldsCardProps = {
  draft: Pick<ContactDraft, HandleFormField>;
  onChange: (field: HandleFormField, text: string) => void;
  onBlur?: HandleFieldProps['onBlur'];
  fieldProps?: (field: HandleFormField) => Pick<HandleFieldProps, 'isFilled' | 'isDuplicate'>;
  isOpenable?: boolean;
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
};

export default function HandleFieldsCard({
  draft,
  onChange,
  onBlur,
  fieldProps,
  isOpenable,
  children,
  style,
}: HandleFieldsCardProps) {
  return (
    <Card style={style}>
      {children}
      {HANDLE_FIELDS.map(({ field, label, placeholder }, index) => (
        <View key={field}>
          {(index > 0 || !!children) && <Divider />}
          <HandleField
            field={field}
            label={label}
            value={draft[field]}
            onChangeText={(text) => onChange(field, text)}
            onBlur={(event) => {
              const text = draft[field];
              if (field !== 'phoneNumber' && canonicalHandle(text, field) !== text)
                onChange(field, canonicalHandle(text, field));
              onBlur?.(event);
            }}
            placeholder={placeholder}
            isOpenable={isOpenable}
            {...fieldProps?.(field)}
          />
        </View>
      ))}
    </Card>
  );
}
