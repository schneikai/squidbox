import { StyleSheet, View } from 'react-native';

import SuperPressable from '@/components/SuperPressable';
import ContactAvatar, { type ContactAvatarProps } from '@/features/contact-avatar/ContactAvatar';
import { shadows, sizes } from '@/styles/designTokens';

/** A contact page's hero avatar, raised off the page; `onDoublePress` is what a double tap on it does (the favorite). */
type ContactHeroAvatarProps = {
  contact: ContactAvatarProps['contact'];
  onDoublePress: () => void;
};

export default function ContactHeroAvatar({ contact, onDoublePress }: ContactHeroAvatarProps) {
  return (
    <View style={styles.hero}>
      <View style={[styles.raised, shadows.avatar]}>
        <SuperPressable onDoublePress={onDoublePress} accessibilityHint="Double tap to favorite">
          <ContactAvatar contact={contact} size="hero" />
        </SuperPressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    alignSelf: 'center',
  },
  raised: {
    borderRadius: sizes.avatar.hero / 2,
  },
});
