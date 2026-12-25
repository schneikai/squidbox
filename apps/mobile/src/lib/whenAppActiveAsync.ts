import { AppState } from 'react-native';

import isAppActive from './isAppActive';

// Resolves once Squidbox is in front (isAppActive): at once when it is, else at its next change to
// 'active'. Aborting `signal` resolves it too, and drops its listener: the caller checks the signal.
export default function whenAppActiveAsync(signal?: AbortSignal): Promise<void> {
  if (isAppActive() || signal?.aborted) return Promise.resolve();
  return new Promise((resolve) => {
    const subscription = AppState.addEventListener('change', () => {
      if (isAppActive()) end();
    });
    function end() {
      subscription.remove();
      signal?.removeEventListener('abort', end);
      resolve();
    }
    signal?.addEventListener('abort', end, { once: true });
  });
}
