import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native';

import TextInput, { type TextInputProps } from '@/components/TextInput';
import LabelledRow from '@/features/contact-detail/LabelledRow';
import { space } from '@/styles/designTokens';

/**
 * A row of a card with its label on the left and its text field on the right (HandleField,
 * SuggestionField), in LabelledRow's frame. `children` sit after the text (marks, a button);
 * `endsWithButton` gives a 44 pt button at the end its slot instead of the right inset. The other
 * props are TextInput's, with no corrections unless they say so.
 */
type LabelledInputRowProps = Omit<TextInputProps, 'style'> & {
  label: string;
  endsWithButton?: boolean;
  children?: ReactNode;
};

export default function LabelledInputRow({ label, endsWithButton, children, ...inputProps }: LabelledInputRowProps) {
  return (
    <LabelledRow label={label} endsWithButton={endsWithButton}>
      <TextInput accessibilityLabel={label} autoCorrect={false} {...inputProps} style={styles.input} />
      {children}
    </LabelledRow>
  );
}

const styles = StyleSheet.create({
  input: {
    flex: 1,
    minWidth: 0, // a web input is as wide as its text box otherwise, which pushes the button out
    paddingVertical: space.lg,
  },
});
