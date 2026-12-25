import type { Page } from 'playwright/test';

import { expect, test } from './fixtures';
import { addContact, button, uniqueName, withDialog } from './helpers';

// Opens Edit contact from the contact's page.
async function openEdit(page: Page) {
  await button(page.getByTestId('contact-screen').last(), 'Edit').click();
  return page.getByTestId('edit-contact-sheet');
}

test("a contact's page has no text fields and shows only the handles that hold something, and Edit → Save shows a new handle there, after a reload too", async ({
  page,
}) => {
  const contact = await addContact(page, uniqueName('Juniper Hale'), 'trailnotes');
  await expect(contact.getByRole('textbox')).toHaveCount(0);
  await expect(contact.getByText('@trailnotes', { exact: true })).toBeVisible();
  await expect(contact.getByText('Instagram', { exact: true })).toHaveCount(0);

  const sheet = await openEdit(page);
  await sheet.getByRole('textbox', { name: 'Instagram', exact: true }).fill('juniper.trails');
  await button(sheet, 'Save').click();
  await expect(sheet).toBeHidden();
  await expect(contact.getByText('@juniper.trails', { exact: true })).toBeVisible();

  await page.reload();
  await expect(page.getByTestId('contact-screen').getByText('@juniper.trails', { exact: true })).toBeVisible();
});

test('× in Edit contact with a change asks first: Keep editing keeps the draft, Discard leaves the page as it was', async ({
  page,
}) => {
  const contact = await addContact(page, uniqueName('Rowan Pike'), 'trailnotes');
  const sheet = await openEdit(page);
  const xField = sheet.getByRole('textbox', { name: 'X', exact: true });
  await xField.fill('rowan.climbs');

  await withDialog(
    page,
    (dialog) => dialog.dismiss(),
    () => button(sheet, 'Close').click(),
  );
  await expect(xField).toHaveValue('rowan.climbs');

  await withDialog(
    page,
    (dialog) => dialog.accept(),
    () => button(sheet, 'Close').click(),
  );
  await expect(sheet).toBeHidden();
  await expect(contact.getByText('@trailnotes', { exact: true })).toBeVisible();
  await expect(contact.getByText('@rowan.climbs', { exact: true })).toHaveCount(0);
});

test("a location and a list added in Edit contact are the draft's: the page shows them only after Save", async ({
  page,
}) => {
  const contact = await addContact(page, uniqueName('Sage Moreno'));
  const sheet = await openEdit(page);

  await button(sheet, 'Add location').click();
  await page.getByRole('textbox', { name: 'City', exact: true }).last().fill('Squamish');
  await page.getByRole('textbox', { name: 'Country', exact: true }).last().fill('Canada');
  await button(page, 'Add').last().click();
  await expect(sheet.getByText('Squamish', { exact: true })).toBeVisible();
  await button(sheet, 'Add to list').click();
  await page
    .getByRole('button', { name: /^Hiking crew \d+ contacts$/ })
    .last()
    .click();
  await button(page, 'Done').last().click();
  await expect(sheet.getByText('Hiking crew', { exact: true })).toBeVisible();
  await expect(contact.getByText('Squamish', { exact: true })).toHaveCount(0);
  await expect(button(contact, 'Hiking crew')).toHaveCount(0);

  await button(sheet, 'Save').click();
  await expect(sheet).toBeHidden();
  await expect(contact.getByText('Squamish', { exact: true })).toBeVisible();
  await expect(button(contact, 'Hiking crew')).toBeVisible();
});

test('Delete contact in Edit contact returns to Contacts without the contact, and nothing says it was deleted', async ({
  page,
}) => {
  const name = uniqueName('Linden Ash');
  await addContact(page, name);
  const sheet = await openEdit(page);
  const unexpected: string[] = [];

  await withDialog(
    page,
    async (dialog) => {
      page.on('dialog', async (later) => {
        unexpected.push(later.message());
        await later.dismiss();
      });
      await dialog.accept();
    },
    () => button(sheet, 'Delete contact').click(),
  );

  const contacts = page.getByTestId('contacts-screen');
  await expect(sheet).toBeHidden();
  await expect(page.getByTestId('contact-screen')).toHaveCount(0);
  await expect(contacts.getByText(name, { exact: true })).toHaveCount(0);
  await expect(contacts).toBeVisible();
  // An alert would come once the page under the sheet is back in focus.
  await page.waitForTimeout(1000);
  expect(unexpected).toEqual([]);
});
