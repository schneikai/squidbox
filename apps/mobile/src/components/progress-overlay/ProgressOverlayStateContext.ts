import { createContext } from 'react';

// A finished run waiting for the user (useRunWithProgress's `ready`): its title, and the button
// that goes on.
export type OverlayReady = { title: string; actionLabel: string; onAction: () => void };

// `mode`: what covers the screen, a run's progress (or its ready state, while `ready` is set) or a
// blocking spinner.
export type ProgressOverlayState = {
  mode: 'progress' | 'blocking' | null;
  progress: number;
  cancel: (() => void) | null;
  note: string | null;
  ready: OverlayReady | null;
};

// Volatile overlay state ({ mode, progress, cancel, note, ready }) — kept SEPARATE from the stable actions context so
// that frequent updateProgress() ticks re-render only the overlay hosts, not every action consumer
// (the asset grid etc.). Only ProgressOverlayHost reads this.
const ProgressOverlayStateContext = createContext<ProgressOverlayState>({
  mode: null,
  progress: 0,
  cancel: null,
  note: null,
  ready: null,
});

export default ProgressOverlayStateContext;
