import { type ContactRecord, parseHandle } from '@squidbox/shared';
import { Fragment } from 'react';
import { type StyleProp, StyleSheet, Text, type ViewStyle } from 'react-native';

import LabelledRow from './LabelledRow';
import { HANDLE_FIELDS, type HandleFormField } from './contactFields';
import handleLink from './handleLink';
import openContactLinkAsync from './openContactLinkAsync';

import Card from '@/components/Card';
import Divider from '@/components/Divider';
import IconSlotContext from '@/components/IconSlotContext';
import MenuButton from '@/components/MenuButton';
import MenuOption from '@/components/popup-menu-options/MenuOption';
import useCopyText from '@/hooks/useCopyText';
import { colors, textStyles } from '@/styles/designTokens';

/**
 * A contact page's handles and phone number, read-only: a card of the rows (HANDLE_FIELDS) that hold
 * something, the label on the left and the value as stored on the right, none when none does. A tap
 * opens it where it lives (openContactLinkAsync): a handle's profile, a WhatsApp chat for the phone
 * number. A handle with a link ends with a ⋯ of Copy handle (`@maya`, unless it holds a link that is
 * no profile) and Copy link (handleLink). style is for layout only.
 */
type HandleRowsCardProps = { contact: Pick<ContactRecord, HandleFormField>; style?: StyleProp<ViewStyle> };

export default function HandleRowsCard({ contact, style }: HandleRowsCardProps) {
  const copy = useCopyText();
  const rows = HANDLE_FIELDS.flatMap(({ field, label }) => {
    const value = contact[field];
    return value ? [{ field, label, value }] : [];
  });

  if (rows.length === 0) return null;

  return (
    <Card style={style}>
      {rows.map(({ field, label, value }, index) => {
        const handleField = field === 'phoneNumber' ? null : field;
        const link = handleField && handleLink(handleField, value);
        // The profile's handle, for Copy handle: none for a link that is no profile.
        const handle = handleField && parseHandle(value, handleField).handle;
        return (
          <Fragment key={field}>
            {index > 0 && <Divider />}
            <LabelledRow
              label={label}
              endsWithButton={!!link}
              onPress={() => openContactLinkAsync(field, value)}
              accessibilityLabel={`${label}, ${value}`}
              accessibilityHint={handleField ? `Opens on ${label}` : 'Messages on WhatsApp'}
              trailing={
                !!link && (
                  // A full 44 pt slot, so its icon sits as far in from the card's edge as the rows' text does.
                  <IconSlotContext.Provider value>
                    <MenuButton accessibilityLabel={`${label} options`}>
                      {!!handle && <MenuOption label="Copy handle" icon="mention" onPress={() => copy(`@${handle}`)} />}
                      <MenuOption label="Copy link" icon="link" onPress={() => copy(link)} />
                    </MenuButton>
                  </IconSlotContext.Provider>
                )
              }
            >
              <Text style={[textStyles.body, styles.value]} numberOfLines={1}>
                {value}
              </Text>
            </LabelledRow>
          </Fragment>
        );
      })}
    </Card>
  );
}

const styles = StyleSheet.create({
  value: {
    flex: 1,
    color: colors.text.primary,
  },
});
