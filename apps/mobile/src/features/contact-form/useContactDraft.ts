import ContactDraftContext, { type ContactDraftValue } from './ContactDraftContext';

import useRequiredContext from '@/hooks/useRequiredContext';

export default function useContactDraft(): ContactDraftValue {
  return useRequiredContext(ContactDraftContext, 'useContactDraft needs a ContactDraftProvider above it');
}
