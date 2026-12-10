import { Alert } from 'react-native';

import assetFileUnavailableMessages from './assetFileUnavailableMessages';
import deleteStaleDownloadsAsync from './deleteStaleDownloadsAsync';
import fetchAssetFileAsync from './fetchAssetFileAsync';
import getAssetFileSourcesAsync from './getAssetFileSourcesAsync';
import getAssetFileStatusAsync, { type AssetFileAsset, type AssetFileLocation } from './getAssetFileStatusAsync';
import isUnavailableStatus from './isUnavailableStatus';

import useRunWithProgress, { type RunWithProgressOptions } from '@/components/progress-overlay/useRunWithProgress';
import { libraryClosedSignal } from '@/library/current';
import useOpenLibrary from '@/library/useOpenLibrary';
import useCloud from '@/providers/cloud/useCloud';
import apiErrorMessage from '@/utils/cloud-api/apiErrorMessage';

// One run at a time, app-wide: one progress ring, and a tap while it's up is ignored.
let isRunning = false;

// How long the URL of a queued download lives (seconds): a background download waits out a lost
// connection, so its URL has to outlast that wait.
const QUEUED_URL_EXPIRES_IN = 24 * 60 * 60;

// We throttle the progress updates because the frequent rerendering slows down the download.
const PROGRESS_THROTTLE = 250; // ms

// The downloads go on in the background, until iOS ends the app (research: a force-quit cancels
// background transfers).
const BACKGROUND_NOTE = 'You can switch apps while it downloads. Closing Squidbox in the app switcher stops it.';

type RunWithAssetFilesOptions = Pick<RunWithProgressOptions, 'countsDone' | 'ready'> & { failureTitle: string };

/**
 * Gets assets' full-resolution files at hand through useRunWithProgress (with its options) and
 * resolves each distinct asset's local uri (a presigned URL on web, which keeps no files), in the
 * order the assets were given: `[{ asset, uri }]`. The same asset twice (a thread reusing a photo)
 * is fetched once (its download folder is its filename).
 *
 * Every download starts at once, as a background task that runs on while Squidbox is away (see
 * downloadAssetFileAsync), with every URL from one request. The ring follows their sum; Cancel, or
 * the library closing (a switch, a sign-out), stops them all, and so does the first one that fails,
 * whose error the overlay alerts (once Squidbox is in front). Alerts why when one can't be had
 * (checked up front, without asking the cloud for URLs, so nothing starts that can't finish). A tap
 * while a run is going is ignored.
 *
 * The files may be read after it resolves: downloads are kept, and reused, for a day after their
 * last use (deleteStaleDownloadsAsync, at the start of each run, removes them after). Resolves
 * `null` when it alerted, was cancelled, a run was going, or the library closed (even after the
 * `ready` state's button).
 */
export default function useRunWithAssetFiles() {
  const { isAuthenticated } = useCloud();
  const runWithProgress = useRunWithProgress();
  const { paths: library } = useOpenLibrary();

  return async function runWithAssetFilesAsync<A extends AssetFileAsset>(
    assets: readonly A[],
    { failureTitle, countsDone, ready }: RunWithAssetFilesOptions,
  ): Promise<{ asset: A; uri: string }[] | null> {
    if (isRunning) return null;
    isRunning = true;

    try {
      // `filename` is the file's storage name and the only key an AssetFileAsset has.
      const unique = [...new Map(assets.map((asset) => [asset.filename, asset])).values()];
      if (await alertIfUnavailableAsync(unique, { isAuthenticated, library })) return null;
      const libraryClosed = libraryClosedSignal();

      let files: { asset: A; uri: string }[] = [];
      const isDone = await runWithProgress(
        async ({ onProgress, signal }) => {
          await deleteStaleDownloadsAsync(library);
          const sources = (
            await getAssetFileSourcesAsync(unique, { isAuthenticated, library }, { expiresIn: QUEUED_URL_EXPIRES_IN })
          ).map((source, index) => {
            if (source.status) throw new Error(`${unique[index].filename} is ${source.status}`);
            return source;
          });

          // Follows Cancel and the library's close; the first failure aborts it too.
          const batch = new AbortController();
          const abort = () => batch.abort();
          for (const followed of [signal, libraryClosed]) {
            if (followed.aborted) abort();
            else followed.addEventListener('abort', abort, { once: true });
          }

          const progress = batchProgress(unique.length, onProgress);
          const errors: unknown[] = [];
          const fetches = unique.map(async (asset, index) => {
            try {
              const uri = await fetchAssetFileAsync(asset, sources[index], {
                library,
                onProgress: (share) => progress.update(index, share),
                signal: batch.signal,
              });
              progress.land(index);
              return { asset, uri };
            } catch (error) {
              // The first is the cause; the ones after it are the batch's abort.
              errors.push(error);
              batch.abort();
              throw error;
            }
          });
          // Every download has ended (and cleaned up after itself) before the overlay alerts.
          await Promise.allSettled(fetches);
          progress.stop();
          for (const followed of [signal, libraryClosed]) followed.removeEventListener('abort', abort);
          if (errors.length > 0) throw errors[0];
          files = await Promise.all(fetches);
        },
        { failureTitle, countsDone, note: BACKGROUND_NOTE, ready },
      );
      return isDone && !libraryClosed.aborted ? files : null;
    } catch (error) {
      // The up-front checks: runWithProgress alerts what fails after them.
      Alert.alert(failureTitle, apiErrorMessage(error));
      return null;
    } finally {
      isRunning = false;
    }
  };
}

// The ring's progress over a batch of files downloading at once: `onProgress(landed, total, the
// unlanded files' shares summed)`, at most every PROGRESS_THROTTLE ms, and at once when one lands.
function batchProgress(total: number, onProgress: (done: number, total: number, current?: number) => void) {
  const shares = new Array<number>(total).fill(0);
  const landed = new Array<boolean>(total).fill(false);
  let lastReport = 0;
  let pending: ReturnType<typeof setTimeout> | null = null;

  function report() {
    if (pending) clearTimeout(pending);
    pending = null;
    lastReport = Date.now();
    const current = shares.reduce((sum, share, index) => (landed[index] ? sum : sum + share), 0);
    onProgress(landed.filter(Boolean).length, total, current);
  }

  return {
    update(index: number, share: number) {
      shares[index] = share;
      const wait = lastReport + PROGRESS_THROTTLE - Date.now();
      if (wait <= 0) report();
      else pending ??= setTimeout(report, wait);
    },
    land(index: number) {
      landed[index] = true;
      report();
    },
    stop() {
      if (pending) clearTimeout(pending);
      pending = null;
    },
  };
}

async function alertIfUnavailableAsync(
  assets: readonly AssetFileAsset[],
  options: AssetFileLocation,
): Promise<boolean> {
  for (const asset of assets) {
    const status = await getAssetFileStatusAsync(asset, options);
    const unavailable = isUnavailableStatus(status) ? assetFileUnavailableMessages[status] : null;
    if (unavailable) {
      Alert.alert(unavailable.title, unavailable.message);
      return true;
    }
  }
  return false;
}
