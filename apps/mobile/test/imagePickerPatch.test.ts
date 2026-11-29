import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';

// iOS swipes even a full-screen photo picker away from the screen's edge, so a drag-select that
// starts in the first column dismissed the picker instead of selecting (pickImageFromMediaLibrary).
// patches/ (applied on install by the root postinstall) makes expo-image-picker's PHPicker modal, so
// only Cancel or Add closes it. The picker needs a native runtime this suite doesn't have, so this
// checks the native source the build compiles.
const require = createRequire(import.meta.url);
const root = dirname(require.resolve('expo-image-picker/package.json'));

describe('expo-image-picker as installed', () => {
  it("doesn't let a swipe dismiss the photo picker during a drag-select", () => {
    const code = readFileSync(join(root, 'ios/ImagePickerHandler.swift'), 'utf8').replace(/\/\/.*$/gm, '');
    const phPicker = code.slice(code.indexOf('extension PHPickerViewController'));
    expect(phPicker).toMatch(/self\.isModalInPresentation = true/);
  });
});
