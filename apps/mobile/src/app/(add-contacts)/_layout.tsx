import { Stack } from 'expo-router';

import SheetStack from '@/components/sheet-route/SheetStack';
import { PAGE_OVER_SHEET_OPTIONS } from '@/components/sheet-route/stackScreenOptions';

// The Add contacts sheet: the contacts to pick, then a contact it opens (its avatar), pushed inside the
// sheet so the picks stay, and a photo of theirs as a page over it.
export const unstable_settings = { anchor: 'add-contacts/index' };

export default function AddContactsLayout() {
  return (
    <SheetStack>
      <Stack.Screen name="asset/[assetId]" options={PAGE_OVER_SHEET_OPTIONS} />
    </SheetStack>
  );
}
