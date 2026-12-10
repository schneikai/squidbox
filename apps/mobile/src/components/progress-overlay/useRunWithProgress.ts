import { Alert } from 'react-native';

import useProgressOverlay from './useProgressOverlay';

import useHaptics from '@/hooks/useHaptics';
import isAppActive from '@/lib/isAppActive';
import whenAppActiveAsync from '@/lib/whenAppActiveAsync';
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
  ready?: { title: string; actionLabel: string };
};
export type RunWithProgress = (action: ProgressAction, options?: RunWithProgressOptions) => Promise<boolean>;

/**
 * Runs an action behind the progress overlay with a Cancel button: `run((options) => …, { failureTitle })`
 * passes `{ onProgress, signal }`, the batch options the providers' bulk methods take (see
 * writeInBatches). `onProgress(done, total, current)` moves the ring: `done` items finished plus
 * `current`, the running items' shares (0–1 each), summed. Cancel aborts `signal`: bulk writes stop
 * between batches, a download stops at once (rejecting with an `AbortError`). A failure, or a Cancel
 * after some items, is shown here with how many were done (unless `countsDone: false`), so every
 * caller gets it, once Squidbox is in front (an action may end while the user is away); resolves to
 * whether the action finished (the action resolves to `false` when it stopped early, as
 * writeInBatches does).
 *
 * With `ready`, an action that finishes while Squidbox is away doesn't go on by itself: the overlay
 * waits with its title and button, resolving `true` on the button and `false` on Cancel.
 */
export default function useRunWithProgress(): RunWithProgress {
  const { show, showReady, hide, updateProgress } = useProgressOverlay();
  const haptics = useHaptics();

  return async function runWithProgress(
    action,
    { failureTitle = "Couldn't finish", countsDone = true, note, ready } = {},
  ) {
    const controller = new AbortController();
    let progress: Progress | null = null;
    const onProgress = (done: number, total: number, current = 0) => {
      if (countsDone) progress = { done, total };
      updateProgress(((done + current) / total) * 100);
    };

    show({ onCancel: () => controller.abort(), note });
    let finished: boolean | void;
    try {
      finished = await action({ onProgress, signal: controller.signal });
    } catch (error) {
      if ((error as Error | null)?.name !== 'AbortError') {
        console.error('Action failed', error);
        const done = doneText(progress);
        const message = apiErrorMessage(error);
        await whenAppActiveAsync();
        hide();
        haptics.error();
        Alert.alert(failureTitle, done ? `${message}\n\n${done} were done before that.` : message);
        return false;
      }
      finished = false;
    }

    if (finished !== false) {
      if (!ready || isAppActive()) {
        hide();
        return true;
      }
      const isGoing = await new Promise<boolean>((resolve) =>
        showReady({ ...ready, onAction: () => resolve(true), onCancel: () => resolve(false) }),
      );
      hide();
      return isGoing;
    }

    // Cancelled: what came before stays done (batches commit one by one, files are saved one by one).
    hide();
    const done = doneText(progress);
    if (!done) return false;
    await whenAppActiveAsync();
    Alert.alert('Stopped', `${done} done.`);
    return false;
  };
}

type Progress = { done: number; total: number };

function doneText(progress: Progress | null): string | null {
  return progress?.done ? `${progress.done} of ${progress.total}` : null;
}
