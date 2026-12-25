import type { BrowserContext, Locator, Page } from 'playwright/test';

import { expect, test } from './fixtures';
import { allowClipboard, button, clipboard, openPost, postCards, postText, withDialog } from './helpers';

// The mock post that mentions Sam Ridge by chip, with a sent Bluesky copy of his own, an unsent
// Instagram one that shows the post (Sam has no Instagram handle) and an untouched X card.
const CHIP_POST = 'Lost in the forest for a day with';

test.beforeEach(async ({ context }: { context: BrowserContext }) => {
  await allowClipboard(context);
});

// Opens the post with `text` from the posts list (the newest of them), then its ⋯ menu's `item`.
async function fromPostMenu(page: Page, text: string, item: string) {
  const post = await openPost(page, text);
  await button(post, 'Post options').click();
  await page.getByRole('menuitem', { name: item, exact: true }).click();
  return post;
}

// His channels, in his order: every post has a card for each.
const CHANNELS = ['Bluesky', 'X', 'Instagram'];

// A warning's yellow (colors.background.note): the fill of a chip whose contact has no handle on the channel.
const WARNING_FILL = 'rgb(254, 246, 199)';

const sendSheet = (page: Page) => page.getByTestId('send-to-channels-sheet');
const copyCard = (sheet: Locator, channel: string) => sheet.getByLabel(`${channel} copy`, { exact: true });
// A tap on a card: an unsent one's composer, a sent one as it went out.
const tapCard = (sheet: Locator, channel: string) =>
  copyCard(sheet, channel).getByText(channel, { exact: true }).click();
// The card's ⋯, then its `item`.
async function fromCardMenu(page: Page, sheet: Locator, channel: string, item: string) {
  await button(copyCard(sheet, channel), `${channel} copy options`).click();
  await page.getByRole('menuitem', { name: item, exact: true }).click();
}

test("a post card's copy icon asks for which channel, names a contact without a handle there, and copies the chip as the contact's handle", async ({
  page,
}) => {
  await button(await openPost(page, CHIP_POST), 'Copy text').click();
  await expect(page.getByText('No handle', { exact: true }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Bluesky', exact: false }).first().click();

  await expect.poll(() => clipboard(page)).toBe('Lost in the forest for a day with @ridgeline.bsky.social 🌲');
});

test('a tap on a sent copy opens it as it went out, and its copy icon copies for its channel without asking', async ({
  page,
}) => {
  await fromPostMenu(page, CHIP_POST, 'Send to channels');
  await tapCard(sendSheet(page), 'Bluesky');
  const copy = page.getByTestId('channel-copy-screen');
  await expect(copy.getByText('@ridgeline.bsky.social')).toBeVisible();
  // The copy's first post's icon.
  await button(copy, 'Copy text').first().click();

  await expect
    .poll(() => clipboard(page))
    .toBe('A whole day under the trees with @ridgeline.bsky.social. Best shots below 🌲');
});

test('the sheet opens with a card per channel filled from the post, and Send all marks them all sent', async ({
  page,
}) => {
  await fromPostMenu(page, 'Coffee and a view', 'Send to channels');
  const sheet = sendSheet(page);
  for (const channel of CHANNELS)
    await expect(copyCard(sheet, channel).getByText('Coffee and a view. That is all.')).toBeVisible();
  await expect(button(sheet, 'Add channel')).toBeHidden();

  await button(sheet, 'Send all').click();
  for (const channel of CHANNELS) await expect(copyCard(sheet, channel).getByText(/^Sent /)).toBeVisible();
  await expect(button(sheet, 'Send all')).toBeHidden();
});

test("Remove takes a channel's card away for good, and + brings the only removed one back at once", async ({
  page,
}) => {
  const post = await fromPostMenu(page, 'First light over the hills', 'Send to channels');
  const sheet = sendSheet(page);
  await withDialog(
    page,
    (dialog) => dialog.accept(),
    () => fromCardMenu(page, sheet, 'X', 'Remove'),
  );
  await expect(copyCard(sheet, 'X')).toBeHidden();
  await button(sheet, 'Close').click();
  await expect(sheet).toBeHidden();

  await button(post, 'Post options').click();
  await page.getByRole('menuitem', { name: 'Send to channels', exact: true }).click();
  await expect(copyCard(sheet, 'Bluesky')).toBeVisible();
  await expect(copyCard(sheet, 'X')).toBeHidden();
  await expect(button(sheet, 'Add channel')).toBeHidden();
  await button(sheet, 'Add X').click();

  await expect(copyCard(sheet, 'X')).toBeInViewport();
  await expect(button(sheet, 'Add X')).toBeHidden();
});

test("a tap on an untouched card opens its composer, and Save makes it the channel's own copy", async ({ page }) => {
  await fromPostMenu(page, 'First light over the hills', 'Send to channels');
  const card = copyCard(sendSheet(page), 'Bluesky');
  await tapCard(sendSheet(page), 'Bluesky');
  const editor = page.getByTestId('channel-copy-editor');
  await expect(button(editor, 'Save')).toBeDisabled();
  await postText(editor).fill('First light, just for Bluesky');
  await button(editor, 'Save').click();

  await expect(editor).toBeHidden();
  await expect(card.getByText('First light, just for Bluesky')).toBeVisible();
});

test("Use on an idea in a copy's composer puts in the chip of a name the idea marks", async ({ page, assistant }) => {
  assistant.chatAnswer = () => ({ reply: '', postOptions: ['Back in the forest with @[Sam Ridge]'] });
  await fromPostMenu(page, CHIP_POST, 'Send to channels');
  await tapCard(sendSheet(page), 'X');
  const editor = page.getByTestId('channel-copy-editor');
  await button(editor, 'Post ideas').click();
  await button(editor, 'Use').click();

  // A chip, yellow as Sam has no X handle.
  await expect(button(postText(editor), 'Sam Ridge').last()).toHaveCSS('background-color', WARNING_FILL);
  await withDialog(
    page,
    (dialog) => dialog.accept(),
    () => button(editor, 'Back').click(),
  );
});

test("an idea in a copy's composer reads its chip as the contact's handle on that channel", async ({
  page,
  assistant,
}) => {
  assistant.chatAnswer = () => ({ reply: '', postOptions: ['Back in the forest with @[Sam Ridge]'] });
  // A post with Sam's chip and an untouched Bluesky card: Sam has a handle only there.
  await fromPostMenu(page, 'Summer recap, part 1, with', 'Send to channels');
  await tapCard(sendSheet(page), 'Bluesky');
  const editor = page.getByTestId('channel-copy-editor');
  await button(editor, 'Post ideas').click();

  // The post's chip and the idea's.
  await expect(editor.getByText('@ridgeline.bsky.social', { exact: true })).toHaveCount(2);
});

test("a copy's chip of a contact without a handle there is yellow until the handle is added in Edit contact from the contact's page it opens inside the sheet, and Send now locks it until it's marked as not sent, the last unsent card sent from the bottom", async ({
  page,
}) => {
  await fromPostMenu(page, CHIP_POST, 'Send to channels');
  const sheet = sendSheet(page);
  const card = copyCard(sheet, 'Instagram');
  await expect(button(card, 'Sam Ridge, no handle')).toHaveCSS('background-color', WARNING_FILL);
  await expect(card.getByText('Missing handle', { exact: true })).toBeVisible();
  await tapCard(sheet, 'Instagram');
  const editor = page.getByTestId('channel-copy-editor');
  // Yellow in its composer too, with a note saying what that means.
  await expect(button(postText(editor), 'Sam Ridge')).toHaveCSS('background-color', WARNING_FILL);
  await expect(editor.getByText('Missing handle. Tap the name to add one.', { exact: true })).toBeVisible();
  await button(editor, 'Back').click();

  await button(card, 'Sam Ridge, no handle').click();
  // The contact's page, pushed inside the sheet: the handle saved in its Edit is kept on the way back.
  const contact = page.getByTestId('contact-screen').last();
  await button(contact, 'Edit').click();
  const edit = page.getByTestId('edit-contact-sheet');
  await edit.getByRole('textbox', { name: 'Instagram', exact: true }).fill('samridge.pics');
  await button(edit, 'Save').click();
  await expect(edit).toBeHidden();
  await button(contact, 'Back').click();
  await expect(button(card, '@samridge.pics')).toBeVisible();
  await expect(card.getByText('Missing handle', { exact: true })).toBeHidden();

  await fromCardMenu(page, sheet, 'Instagram', 'Send now');
  await expect(card.getByText(/^Sent /)).toBeVisible();
  await expect.poll(() => clipboard(page)).toBe('Lost in the forest for a day with @samridge.pics 🌲');
  // X is the last unsent card: the sheet's bottom action sends it, so the card has no Send now of its own.
  await expect(button(sheet, 'Send to X')).toBeVisible();
  await button(copyCard(sheet, 'X'), 'X copy options').click();
  await expect(page.getByRole('menuitem', { name: 'Remove', exact: true })).toBeVisible();
  await expect(page.getByRole('menuitem', { name: 'Send now', exact: true })).toBeHidden();
  // A tap beside the menu closes it.
  await page.mouse.click(5, 5);
  await expect(page.getByRole('menuitem', { name: 'Remove', exact: true })).toBeHidden();

  await fromCardMenu(page, sheet, 'Instagram', 'Mark as not sent');
  await expect(card.getByText(/^Sent /)).toBeHidden();
  await expect(button(sheet, 'Send all')).toBeVisible();
});

test("a repost starts with the post's own copies, unsent, and a card for every other channel", async ({ page }) => {
  const cards = postCards(page.getByTestId('posts-screen')).filter({ hasText: CHIP_POST });
  const post = await fromPostMenu(page, CHIP_POST, 'Repost');
  const shown = await cards.count();
  const editor = page.getByTestId('post-editor');
  await button(editor, 'Add').click();
  await expect(editor).toBeHidden();
  await button(post, 'Back').click();

  // The repost is in the list (the newest) before it is opened.
  await expect(cards).toHaveCount(shown + 1);
  await fromPostMenu(page, CHIP_POST, 'Send to channels');
  const sheet = sendSheet(page);
  for (const channel of CHANNELS) await expect(copyCard(sheet, channel).getByText(/^Sent /)).toBeHidden();
  // The Bluesky copy is his own, so the repost starts with its text; the Instagram one follows the repost.
  await expect(copyCard(sheet, 'Bluesky').getByText('A whole day under the trees', { exact: false })).toBeVisible();
  await expect(button(sheet, 'Send all')).toBeVisible();
});

test("a thread's card for a channel without threads sends and shows only its first post, without the thread's size", async ({
  page,
}) => {
  await fromPostMenu(page, 'Summer recap, part 1', 'Send to channels');
  const sheet = sendSheet(page);
  await expect(copyCard(sheet, 'Bluesky').getByText('4 threads', { exact: false })).toBeVisible();
  const instagram = copyCard(sheet, 'Instagram');
  await expect(instagram.getByText(/threads/)).toBeHidden();
  await expect(instagram.getByText(/has no threads/)).toBeHidden();
  // Opened, it shows only that post too.
  await fromCardMenu(page, sheet, 'Instagram', 'Send now');
  await tapCard(sheet, 'Instagram');
  const opened = page.getByTestId('channel-copy-screen');
  await expect(opened.getByText(/^Summer recap, part 1/)).toBeVisible();
  await expect(opened.getByText(/^Day two/)).toBeHidden();
  await button(opened, 'Back').click();

  // One line: the first post only (Sam goes out as his name or, once an earlier test added it, his handle).
  await expect.poll(() => clipboard(page)).toMatch(/^Summer recap, part 1, with [^\n]+$/);
});
