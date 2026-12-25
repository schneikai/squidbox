import Chip from '@/components/Chip';
import ChipRow from '@/components/ChipRow';
import ScreenSectionHeader from '@/components/ScreenSectionHeader';
import ContactAvatar from '@/features/contact-avatar/ContactAvatar';
import openContact from '@/features/contact-detail/openContact';
import useContactRows from '@/features/contact-list/useContactRows';
import unguarded, { type GuardPress } from '@/lib/unguarded';
import type { ContactScope } from '@/sync/queries/contactQuery';

type ContactChipsSectionProps = {
  scope: ContactScope;
  guardPress?: GuardPress;
  isLive?: boolean;
  isFlush?: boolean;
};

/**
 * A Contacts section that only shows who is in `scope` (on a post's photos, or on a photo opened in
 * a sheet): a chip per contact, opening its page (inside a sheet, pushed inside it: openContact),
 * none when no one is. `guardPress` may wrap the presses (useDetailsPanelDrag's); `isLive: false`
 * reads them once.
 */
export default function ContactChipsSection({
  scope,
  guardPress = unguarded,
  isLive,
  isFlush,
}: ContactChipsSectionProps) {
  const contacts = useContactRows({ scope }, { isLive });

  if (!contacts?.length) return null;

  return (
    <>
      <ScreenSectionHeader title="Contacts" isFlush={isFlush} />
      <ChipRow>
        {contacts.map((contact) => (
          <Chip
            key={contact.id}
            label={contact.name}
            leading={<ContactAvatar contact={contact} size="chip" />}
            onPress={guardPress(() => openContact(contact.id))}
          />
        ))}
      </ChipRow>
    </>
  );
}
