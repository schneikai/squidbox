import { Pressable, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';

import useContactDraft from './useContactDraft';

import Button from '@/components/Button';
import Icon from '@/components/Icon';
import MenuButton from '@/components/MenuButton';
import MenuOption from '@/components/popup-menu-options/MenuOption';
import ContactAvatar, { type ContactAvatarProps } from '@/features/contact-avatar/ContactAvatar';
import usePhotoCrop from '@/providers/photo-crop/usePhotoCrop';
import { colors, press, scale, sizes, space } from '@/styles/designTokens';
import pickImageFromMediaLibrary from '@/utils/media-library/pickImageFromMediaLibrary';

const PLACEHOLDER = sizes.avatar.hero; // as big as the photo it stands for, and the contact page's

/**
 * A contact form's photo (New contact, Edit contact): a camera on a disc until there is a name or a
 * photo (the picture at `uri`, else the contact's stored one), then the avatar, with Add photo under
 * it. The circle and the link pick one photo, choose its square in the draft's crop step
 * (usePhotoCrop, pushed inside the sheet) and hand that one's uri to `onPick`. Once it has a photo
 * the link reads Change photo and opens a menu of Choose photo and Remove photo (`onRemove`).
 */
type ContactAvatarPickerProps = {
  contact: ContactAvatarProps['contact'];
  uri: string | null;
  onPick: (uri: string) => void;
  onRemove: () => void;
  style?: StyleProp<ViewStyle>;
};

export default function ContactAvatarPicker({ contact, uri, onPick, onRemove, style }: ContactAvatarPickerProps) {
  const { openPhotoCrop } = usePhotoCrop();
  const { stepsPath } = useContactDraft();
  const hasPhoto = !!uri || !!contact.avatarFilename;
  const isBlank = !hasPhoto && !contact.name.trim();

  // iOS's own crop step would open the slow legacy picker: the photo is cut to a square here instead.
  async function handlePick() {
    const [picked] =
      (await pickImageFromMediaLibrary({ mediaTypes: ['images'], allowsMultipleSelection: false })) ?? [];
    if (!picked) return;
    const cropped = await openPhotoCrop(picked, `${stepsPath}/crop-photo`);
    if (cropped) onPick(cropped);
  }

  return (
    <View style={[styles.form, style]}>
      {/* The circle picks too, before and after there is a photo, like the link under it. */}
      <Pressable
        onPress={handlePick}
        accessibilityRole="button"
        accessibilityLabel={hasPhoto ? 'Change photo' : 'Add photo'}
        style={({ pressed }) => pressed && press.filled}
      >
        {isBlank ? (
          <View style={styles.placeholder}>
            <Icon name="camera" size={scale(40)} color={colors.accent.base} />
          </View>
        ) : (
          <ContactAvatar contact={contact} uri={uri} size="hero" />
        )}
      </Pressable>
      {hasPhoto ? (
        <MenuButton
          accessibilityLabel="Change photo"
          trigger={({ toggle }) => <Button label="Change photo" onPress={toggle} style={styles.link} />}
        >
          <MenuOption label="Choose photo" icon="image" onPress={handlePick} />
          <MenuOption label="Remove photo" icon="trash" colorPalette="danger" onPress={onRemove} />
        </MenuButton>
      ) : (
        <Button label={hasPhoto ? 'Change photo' : 'Add photo'} onPress={handlePick} style={styles.link} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  form: {
    alignItems: 'center',
  },
  // Its own padding leaves the touch room; it sits close under the photo.
  link: {
    marginTop: -space.sm,
  },
  placeholder: {
    width: PLACEHOLDER,
    height: PLACEHOLDER,
    borderRadius: PLACEHOLDER / 2,
    backgroundColor: colors.accent.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
