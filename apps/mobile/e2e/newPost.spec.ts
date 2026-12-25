import type { Page } from 'playwright/test';

import { expect, test } from './fixtures';
import {
  button,
  expectPostText,
  openTab,
  pickFromSquidbox,
  postCards,
  postText,
  swipeLeft,
  uniqueName,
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
  await expect(page.getByRole('textbox', { name: 'Name', exact: true })).toHaveValue('Maya Lindqvist');
  await button(page, 'Back').last().click();
  await expectPostText(text, `Out with Maya Lindqvist ${after}`);
  await button(editor, 'Add').click();
  const card = postCards(page.getByTestId('posts-screen')).filter({ hasText: after });
  await expect(card.getByLabel('Maya Lindqvist', { exact: true })).toBeVisible();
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
