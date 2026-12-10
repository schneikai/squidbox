import { type ReactNode, useState, useCallback, useMemo } from 'react';

import ProgressOverlayContext, { type ProgressOverlayActions } from './ProgressOverlayContext';
import ProgressOverlayHost from './ProgressOverlayHost';
import ProgressOverlayStateContext, {
  type OverlayReady,
  type ProgressOverlayState,
} from './ProgressOverlayStateContext';

export type ProgressOverlayProviderProps = { children?: ReactNode };
export default function ProgressOverlayProvider({ children }: ProgressOverlayProviderProps) {
  const [mode, setMode] = useState<ProgressOverlayState['mode']>(null);
  const [progress, setProgress] = useState(0);
  const [onCancel, setOnCancel] = useState<(() => void) | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [ready, setReady] = useState<OverlayReady | null>(null);

  // show({ onCancel }) adds a Cancel button; the caller stops at its next chance (see useRunWithProgress)
  // and hides as usual. `note` is a quiet line under it (what not to do while it runs).
  const show = useCallback<ProgressOverlayActions['show']>(({ onCancel = null, note = null } = {}) => {
    setOnCancel(() => onCancel);
    setNote(note);
    setMode('progress');
  }, []);
  // A finished run waits: its title and action replace the ring and the note, over the Cancel.
  const showReady = useCallback<ProgressOverlayActions['showReady']>(({ onCancel, ...ready }) => {
    setOnCancel(() => onCancel);
    setNote(null);
    setProgress(0);
    setReady(ready);
    setMode('ready');
  }, []);
  const showBlocking = useCallback(() => setMode('blocking'), []);
  const hide = useCallback(() => {
    setMode(null);
    setProgress(0);
    setOnCancel(null);
    setNote(null);
    setReady(null);
  }, []);
  const updateProgress = useCallback((value: number) => setProgress(value), []);

  // Actions are stable (memoized on stable callbacks) so action consumers never re-render on a
  // progress tick. The volatile { mode, progress, cancel, note, ready } lives in a separate context read ONLY by
  // the overlay hosts — see ProgressOverlayStateContext — so ticks don't re-render the whole app.
  const actions = useMemo<ProgressOverlayActions>(
    () => ({ show, showReady, showBlocking, hide, updateProgress }),
    [show, showReady, showBlocking, hide, updateProgress],
  );
  const state = useMemo<ProgressOverlayState>(() => {
    // The button goes once pressed.
    const cancel = onCancel
      ? () => {
          onCancel();
          setOnCancel(null);
        }
      : null;
    return { mode, progress, cancel, note, ready };
  }, [mode, progress, onCancel, note, ready]);

  return (
    <ProgressOverlayContext.Provider value={actions}>
      <ProgressOverlayStateContext.Provider value={state}>
        {children}
        {/* Root host — covers the main app. Each sheet mounts its own host too (SheetRoute),
            because an in-tree overlay can't cover a native sheet from the root. */}
        <ProgressOverlayHost />
      </ProgressOverlayStateContext.Provider>
    </ProgressOverlayContext.Provider>
  );
}
