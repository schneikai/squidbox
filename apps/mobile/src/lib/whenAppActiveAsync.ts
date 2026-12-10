import { AppState } from 'react-native';

import isAppActive from './isAppActive';

// Resolves once Squidbox is in front (isAppActive): at once when it is, else at its next change to
// 'active'.
export default function whenAppActiveAsync(): Promise<void> {
  if (isAppActive()) return Promise.resolve();
  return new Promise((resolve) => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      subscription.remove();
      resolve();
    });
  });
}
