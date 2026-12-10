import { useEffect } from 'react';
import { AppState } from 'react-native';

import { requestSync, retryFailuresAndSync } from './worker';

import isAppActive from '@/lib/isAppActive';

// Primary sync triggers (sync-design §8): on app foreground (which first retries the failed pushes,
// §6) and on a plain in-app interval while foregrounded, plus on-mutation (providers call
// requestSync after each write). This is ordinary JS — the opportunistic background top-up
// (expo-background-task) is a later, device-gated addition.
//
// The LAUNCH pull is not fired here: app/_layout.tsx sets the sync target (setSyncTarget) once init is done and
// someone is signed in, which kicks it. requestSync() is a no-op without one. That gate lives in
// the worker so every requestSync caller is covered at once.
const INTERVAL_MS = 30_000;

export default function useSyncTriggers(): void {
  useEffect(() => {
    const interval = setInterval(() => {
      if (isAppActive()) requestSync();
    }, INTERVAL_MS);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') retryFailuresAndSync();
    });
    return () => {
      clearInterval(interval);
      sub.remove();
    };
  }, []);
}
