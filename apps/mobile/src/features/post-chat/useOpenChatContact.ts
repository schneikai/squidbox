import { useSegments } from 'expo-router';
import { useCallback } from 'react';

import openContact from '@/features/contact-detail/openContact';
import useSheetRoute from '@/hooks/useSheetRoute';

/**
 * Opens a tapped mention chip's contact from the chat: pushed inside the sheet the chat is pushed in
 * (New post, the post editor, Compare, Send to channels hold a copy of the contact's page), or, from
 * the chat's own sheet over a post (Chat on its tray), which holds none, once that sheet is closed:
 * the chat keeps everything said in it.
 */
export default function useOpenChatContact() {
  const segments: string[] = useSegments();
  const sheet = useSheetRoute();
  const isChatSheet = segments.includes('(chat)');

  return useCallback(
    (contactId: string) => {
      if (isChatSheet) sheet?.close();
      openContact(contactId);
    },
    [isChatSheet, sheet],
  );
}
