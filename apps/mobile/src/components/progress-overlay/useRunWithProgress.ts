import { Alert, AppState } from 'react-native';

import type { ProgressOverlayActions } from './ProgressOverlayContext';
import type { OverlayReady } from './ProgressOverlayStateContext';
import useProgressOverlay from './useProgressOverlay';

import useHaptics from '@/hooks/useHaptics';
import isAppActive from '@/lib/isAppActive';
import whenAppActiveAsync from '@/lib/whenAppActiveAsync';
import { libraryClosedSignal, openLibraryId } from '@/library/current';
import type { BatchOptions } from '@/sync/writeInBatches';
import apiErrorMessage from '@/utils/cloud-api/apiErrorMessage';

// What an action behind the overlay gets: the batch options the providers' bulk methods take, both
// given, with `current`, the running items' shares, summed.
export type ProgressOptions = Required<BatchOptions> & {
  onProgress: (done: number, total: number, current?: number) => void;
};

// Resolves `false` when it stopped early, as writeInBatches does; otherwise it finished.
export type ProgressAction = (options: ProgressOptions) => Promise<boolean | void>;

// `countsDone: false` for an action whose items only count once all are through (files gathered for
// one share sheet): a failure then shows only its error, and a Cancel nothing. `note` is a quiet line
// on the overlay (what switching apps does to a download). `ready` is what an action that finishes
// while Squidbox is away waits with: a title and the label of the button that goes on.
export type RunWithProgressOptions = {
  failureTitle?: string;
  countsDone?: boolean;
  note?: string;
  ready?: Omit<OverlayReady, 'onAction'>;
};
export type RunWithProgress = (action: ProgressAction, options?: RunWithProgressOptions) => Promise<boolean>;

// How a run ended: its action finished, stopped (Cancel, or the library closing), failed, or finished
// away and then got a Cancel in the ready state.
type Outcome = 'finished' | 'stopped' | 'dismissed' | { error: unknown };

/**
 * Runs an action behind the progress overlay with a Cancel button: `run((options) => …, { failureTitle })`
 * passes `{ onProgress, signal }`, the batch options the providers' bulk methods take (see
 * writeInBatches). `onProgress(done, total, current)` moves the ring: `done` items finished plus
 * `current`, the running items' shares (0–1 each), summed. Cancel aborts `signal`, and so does the
 * open library closing (a switch, a sign-out: what runs is for it): bulk writes stop between batches,
 * a download stops at once (rejecting with an `AbortError`). A failure, or a Cancel after some items,
 * is shown here with how many were done (unless `countsDone: false`), so every caller gets it, once
 * Squidbox is in front (an action may end while the user is away); a closed library shows nothing.
 * Resolves to whether the action finished (the action resolves to `false` when it stopped early, as
 * writeInBatches does), and `false` whenever the library closed, or none was open (a tap during a
 * switch), when the action doesn't run.
 *
 * With `ready`, an action that finishes while Squidbox is away doesn't go on by itself: the overlay
 * waits with its title and button, resolving `true` on the button, `false` on Cancel or when the
 * library closes.
 */
export default function useRunWithProgress(): RunWithProgress {
  const { show, showReady, hide, updateProgress } = useProgressOverlay();
  const haptics = useHaptics();

  return async function runWithProgress(
    action,
    { failureTitle = "Couldn't finish", countsDone = true, note, ready } = {},
  ) {
    if (openLibraryId() === null) return false;
    const libraryClosed = libraryClosedSignal();
    const controller = new AbortController();
    const stop = () => controller.abort();
    libraryClosed.addEventListener('abort', stop, { once: true });
    let progress: Progress | null = null;
    // The ring isn't drawn while Squidbox is away (a download's events go on then): it gets the
    // latest value when Squidbox is back.
    let percent = 0;
    const onProgress = (done: number, total: number, current = 0) => {
      if (countsDone) progress = { done, total };
      percent = ((done + current) / total) * 100;
      if (isAppActive()) updateProgress(percent);
    };
    const appStateChange = AppState.addEventListener('change', () => {
      if (isAppActive()) updateProgress(percent);
    });

    show({ onCancel: stop, note });
    let outcome: Outcome;
    try {
      outcome = (await action({ onProgress, signal: controller.signal })) === false ? 'stopped' : 'finished';
    } catch (error) {
      outcome = (error as Error | null)?.name === 'AbortError' ? 'stopped' : { error };
    } finally {
      libraryClosed.removeEventListener('abort', stop);
      appStateChange.remove();
    }
    if (outcome === 'finished' && ready && !isAppActive()) {
      outcome = (await waitReadyAsync(showReady, ready, libraryClosed)) ? 'finished' : 'dismissed';
    }
    hide();

    if (libraryClosed.aborted) return false;
    if (outcome === 'finished') return true;
    if (outcome === 'dismissed') return false;
    // Stopped: what came before stays done (batches commit one by one, files are saved one by one).
    const done = doneText(progress);
    if (outcome === 'stopped' && !done) return false;
    await whenAppActiveAsync(libraryClosed);
    if (libraryClosed.aborted) return false;
    if (outcome === 'stopped') {
      Alert.alert('Stopped', `${done} done.`);
      return false;
    }
    console.error('Action failed', outcome.error);
    const message = apiErrorMessage(outcome.error);
    haptics.error();
    Alert.alert(failureTitle, done ? `${message}\n\n${done} were done before that.` : message);
    return false;
  };
}

// The ready state, until its button (true), its Cancel or the library closing (false).
function waitReadyAsync(
  showReady: ProgressOverlayActions['showReady'],
  ready: Omit<OverlayReady, 'onAction'>,
  libraryClosed: AbortSignal,
): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    const close = () => resolve(false);
    if (libraryClosed.aborted) return close();
    libraryClosed.addEventListener('abort', close, { once: true });
    const end = (isGoing: boolean) => {
      libraryClosed.removeEventListener('abort', close);
      resolve(isGoing);
    };
    showReady({ ...ready, onAction: () => end(true), onCancel: () => end(false) });
  });
}

type Progress = { done: number; total: number };

function doneText(progress: Progress | null): string | null {
  return progress?.done ? `${progress.done} of ${progress.total}` : null;
}
