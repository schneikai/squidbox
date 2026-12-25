import type { Page } from 'playwright/test';

import { expect, test } from './fixtures';
import {
  addContact,
  button,
  expectPostText,
  openTab,
  pickFromSquidbox,
  postCards,
  postText,
  swipeLeft,
  uniqueName,
  withDialog,
} from './helpers';

// Writes a new post with two photos from the library and adds it. The editor opens from the New
// post sheet (the mock data has posts to repost, so the sheet shows), and Add closes both sheets.
async function addPost(page: Page, text: string) {
  await openTab(page, 'Posts');
  await button(page.getByTestId('posts-screen'), 'Add').click();
  const newPost = page.getByTestId('new-post-sheet');
  await button(newPost, 'New post').click();
  const editor = page.getByTestId('post-editor');
  await button(editor, 'Add photos').click();
  await pickFromSquidbox(page, 2);
  await postText(editor).fill(text);
  await button(editor, 'Add').click();
  await expect(editor).toBeHidden();
  await expect(newPost).toBeHidden();
}

test('Add saves a new post with its photos and lands on the posts list', async ({ page }) => {
  const text = uniqueName('Ridge trail at dawn');

  await addPost(page, text);

  const card = postCards(page.getByTestId('posts-screen')).filter({ hasText: text });
  await expect(card).toBeVisible();
  await expect(card.locator('img')).toHaveCount(2);
});

test('a saved post is still in the list after a reload', async ({ page }) => {
  const text = uniqueName('Creek crossing');
  await addPost(page, text);

  await page.reload();

  await openTab(page, 'Posts');
  await expect(postCards(page.getByTestId('posts-screen')).filter({ hasText: text })).toBeVisible();
});

test("typing @ and part of a name suggests the contact, a tap puts its chip in the text, the chip opens the contact's page inside the editor and Back returns to the draft, and the saved post shows it", async ({
  page,
}) => {
  await openTab(page, 'Posts');
  await button(page.getByTestId('posts-screen'), 'Add').click();
  await button(page.getByTestId('new-post-sheet'), 'New post').click();
  const editor = page.getByTestId('post-editor');
  const text = postText(editor);
  const after = uniqueName('on the ridge');

  await text.pressSequentially('Out with @lind');
  await editor
    .getByTestId('mention-suggestions')
    .getByRole('button', { name: /^Maya Lindqvist, / })
    .click();
  await expect(editor.getByTestId('mention-suggestions')).toBeHidden();
  await text.pressSequentially(after);

  await expectPostText(text, `Out with Maya Lindqvist ${after}`);
  await button(text, 'Maya Lindqvist').click();
  const contact = page.getByTestId('contact-screen').last();
  await expect(contact.getByRole('heading', { name: 'Maya Lindqvist', exact: true })).toBeVisible();
  // Its Edit pushes inside the editor's sheet, with Back.
  await button(contact, 'Edit').click();
  const edit = page.getByTestId('edit-contact-sheet');
  await expect(button(edit, 'Back')).toBeVisible();
  await expect(button(edit, 'Close')).toHaveCount(0);
  await button(edit, 'Back').click();
  await button(contact, 'Back').click();
  await expectPostText(text, `Out with Maya Lindqvist ${after}`);
  await button(editor, 'Add').click();
  const card = postCards(page.getByTestId('posts-screen')).filter({ hasText: after });
  await expect(card.getByLabel('Maya Lindqvist', { exact: true })).toBeVisible();
});

test("Delete contact in Edit contact inside the editor returns to the editor's draft", async ({ page }) => {
  // A contact of its own, so the mock data's stay.
  const name = uniqueName('Alder Quinn');
  const added = await addContact(page, name);
  await button(added, 'Back').click();
  await expect(added).toHaveCount(0);
  await openTab(page, 'Posts');
  await button(page.getByTestId('posts-screen'), 'Add').click();
  await button(page.getByTestId('new-post-sheet'), 'New post').click();
  const editor = page.getByTestId('post-editor');
  const text = postText(editor);
  await text.pressSequentially(`With @${name.split(' ')[0]}`);
  await editor
    .getByTestId('mention-suggestions')
    .getByRole('button', { name: new RegExp(`^${name}`) })
    .click();
  await button(text, name).click();
  await button(page.getByTestId('contact-screen').last(), 'Edit').click();
  const edit = page.getByTestId('edit-contact-sheet');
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
    () => button(edit, 'Delete contact').click(),
  );

  await expect(edit).toBeHidden();
  await expect(editor).toBeVisible();
  await expect(text).toContainText('With ');
  await page.waitForTimeout(1000);
  expect(unexpected).toEqual([]);
});

test("a tap on a photo in the editor opens it, and a swipe goes to the post's next photo, not the library's", async ({
  page,
}) => {
  await openTab(page, 'Posts');
  await button(page.getByTestId('posts-screen'), 'Add').click();
  await button(page.getByTestId('new-post-sheet'), 'New post').click();
  const editor = page.getByTestId('post-editor');
  // Two photos apart in the library: the library's next after the first is another one.
  await button(editor, 'Add photos').click();
  await pickFromSquidbox(page, 1, 0);
  await button(editor, 'Add photos').click();
  await pickFromSquidbox(page, 1, 5);
  const tiles = editor.getByLabel('Show photo', { exact: true });
  const screen = page.getByTestId('asset-screen');
  const title = screen.getByTestId('toolbar-title');

  await tiles.nth(1).click();
  const secondTitle = await title.textContent();
  if (secondTitle === null) throw new Error('The pager title has no text');
  await button(screen, 'Back').click();
  await expect(screen).toBeHidden();
  await tiles.nth(0).click();
  await expect(title).not.toHaveText(secondTitle);
  await swipeLeft(page, screen);

  await expect(title).toHaveText(secondTitle);
});
