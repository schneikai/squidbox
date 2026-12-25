import { Stack } from 'expo-router';

import SheetStack from '@/components/sheet-route/SheetStack';
import { PAGE_OVER_SHEET_OPTIONS } from '@/components/sheet-route/stackScreenOptions';

// The post editor's sheet: the editor, then the assistant chat and the contacts it opens (with the
// albums, posts and lists a contact's page opens), pushed inside the sheet, and a photo as a page over it.
export default function EditorLayout() {
  return (
    <SheetStack>
      <Stack.Screen name="post/[postId]" dangerouslySingular />
      <Stack.Screen name="asset/[assetId]" options={PAGE_OVER_SHEET_OPTIONS} />
    </SheetStack>
  );
}
