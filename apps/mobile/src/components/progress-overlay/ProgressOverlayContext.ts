import { createContext } from 'react';

import type { OverlayReady } from './ProgressOverlayStateContext';

// The overlay's actions (ProgressOverlayProvider): stable, so a progress tick re-renders none of
// their readers. `show({ onCancel })` adds a Cancel button, `show({ note })` a quiet line under it.
// `showReady` swaps the ring for a finished run's title and action button, over the Cancel.
export type ProgressOverlayActions = {
  show: (options?: { onCancel?: (() => void) | null; note?: string | null }) => void;
  showReady: (options: OverlayReady & { onCancel: () => void }) => void;
  showBlocking: () => void;
  hide: () => void;
  updateProgress: (value: number) => void;
};

const ProgressOverlayContext = createContext<ProgressOverlayActions | null>(null);

export default ProgressOverlayContext;
