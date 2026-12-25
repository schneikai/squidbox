import { Stack } from 'expo-router';

import SheetStack from '@/components/sheet-route/SheetStack';
import { PAGE_OVER_SHEET_OPTIONS } from '@/components/sheet-route/stackScreenOptions';

// The Add contacts sheet: the picker, and the contact a row's name opens (with the albums, posts and lists its page
// opens), pushed inside the sheet, so Back returns to the picks as they were; a photo as a page over it.
export const unstable_settings = { anchor: 'add-contacts' };

export default function AddContactsLayout() {
  return (
    <SheetStack>
      <Stack.Screen name="post/[postId]" dangerouslySingular />
      <Stack.Screen name="asset/[assetId]" options={PAGE_OVER_SHEET_OPTIONS} />
    </SheetStack>
  );
}
