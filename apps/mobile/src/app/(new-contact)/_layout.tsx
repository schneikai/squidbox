import SheetStack from '@/components/sheet-route/SheetStack';
import ContactDraftProvider from '@/features/contact-form/ContactDraftProvider';
import initialContactDraftState from '@/features/contact-form/initialContactDraftState';

// The New contact sheet: the form, and its Location, Lists and photo crop steps pushed inside the
// sheet, sharing one draft.
export const unstable_settings = { anchor: 'new-contact/index' };

export default function NewContactLayout() {
  return (
    <ContactDraftProvider initial={initialContactDraftState()} stepsPath="/new-contact">
      <SheetStack />
    </ContactDraftProvider>
  );
}
