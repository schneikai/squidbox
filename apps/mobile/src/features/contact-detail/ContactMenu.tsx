import type { ContactRecord } from '@squidbox/shared';
import { Share } from 'react-native';

import handleLink from './handleLink';

import MenuButton from '@/components/MenuButton';
import MenuOption from '@/components/popup-menu-options/MenuOption';
import useDeleteContact from '@/providers/contacts/useDeleteContact';

/**
 * The contact page's ⋯ menu: share the X profile (with an X handle) and delete. Its lists and photo
 * change in Edit contact.
 */
type ContactMenuProps = {
  contact: Pick<ContactRecord, 'id' | 'name' | 'xHandle'>;
  afterDelete?: () => void;
};

export default function ContactMenu({ contact, afterDelete }: ContactMenuProps) {
  const deleteContactAsync = useDeleteContact();
  const xLink = handleLink('xHandle', contact.xHandle ?? '');

  return (
    <MenuButton accessibilityLabel="Contact options">
      {!!xLink && (
        <MenuOption
          label="Share profile link"
          icon="share"
          onPress={() => Share.share({ url: xLink, message: xLink })}
        />
      )}
      <MenuOption
        label="Delete contact"
        icon="trash"
        colorPalette="danger"
        onPress={() => deleteContactAsync(contact, { beforeDelete: afterDelete })}
      />
    </MenuButton>
  );
}
