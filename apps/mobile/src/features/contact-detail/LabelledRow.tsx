import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, layout, press, scale, sizes, space, textStyles } from '@/styles/designTokens';

// Wide enough for "OnlyFans" and "Country"; a larger text size widens it instead of clipping.
const LABEL_WIDTH = scale(84);
const GAP = space.md;

/** Where a row's text starts, from the card's left edge: what sits under the text lines up there. */
export const LABELLED_INPUT_TEXT_INSET = layout.rowInset + LABEL_WIDTH + GAP;

/**
 * A row of a card with its label on the left and its text on the right (`children`: a field, or a
 * value with what follows it), the label as wide in every row so the cards line up (LabelledInputRow,
 * HandleRowsCard). `onPress` makes the label and the text one button (with its accessibility label
 * and hint); `trailing` sits after it, outside that button (a ⋯ in its own 44 pt slot), since a
 * button can't hold another. `endsWithButton` gives a 44 pt button at the end its slot instead of
 * the right inset. Not SettingsList's Row: its label keeps its own width and its value sits at the
 * row's end, while these rows' text starts at one inset in every card (LABELLED_INPUT_TEXT_INSET).
 */
type LabelledRowProps = {
  label: string;
  endsWithButton?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  trailing?: ReactNode;
  children?: ReactNode;
};

export default function LabelledRow({
  label,
  endsWithButton = false,
  onPress,
  accessibilityLabel,
  accessibilityHint,
  trailing,
  children,
}: LabelledRowProps) {
  const content = (
    <>
      <Text style={[textStyles.body, styles.label]}>{label}</Text>
      {children}
    </>
  );

  return (
    <View style={[styles.row, endsWithButton && styles.endsWithButton]}>
      {onPress ? (
        <Pressable
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel}
          accessibilityHint={accessibilityHint}
          style={({ pressed }) => [styles.pressable, pressed && press.flat]}
        >
          {content}
        </Pressable>
      ) : (
        content
      )}
      {trailing}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: GAP,
    minHeight: scale(52),
    paddingHorizontal: layout.rowInset,
  },
  // The button's glyph ends rowInset from the edge, as a trailing icon's does.
  endsWithButton: {
    paddingRight: layout.rowInset - (sizes.iconButton - sizes.icon) / 2,
  },
  // As tall as the row, so all of it presses.
  pressable: {
    flex: 1,
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    gap: GAP,
  },
  label: {
    minWidth: LABEL_WIDTH,
    color: colors.text.primary,
  },
});
