import type { AssetRecord } from '@squidbox/shared';
import { type DownloadProgress, File } from 'expo-file-system';

import whenAppActiveAsync from '@/lib/whenAppActiveAsync';
import cancelledError from '@/utils/cloud-api/assets/cancelledError';

// What follows the download: the share done (0–1), and the signal that cancels it.
export type DownloadProgressOptions = { onProgress: (share: number) => void; signal: AbortSignal };

/**
 * Fetches an asset's full-resolution file from `downloadUrl` (getAssetFileSourcesAsync's) into
 * `directory`, which the caller creates and removes, and resolves what `onDownloaded(uri)` resolves.
 *
 * The download is a background task (an iOS background URLSession): it runs on while Squidbox is
 * away, and iOS wakes the app when it lands. It is created only while the app is in front, since
 * iOS makes one created from the background discretionary (it waits until the time suits the
 * system), so a fetch started away waits for the app to come back. Its completion is deferred
 * until `onDownloaded` has run (moved the file, say), so iOS keeps the app awake for that.
 *
 * `onProgress` gets the share done (0–1) at every native event; aborting `signal` cancels the
 * download, which rejects with an `AbortError` (also when it lands as the download finishes, so
 * nothing uses a file after a Cancel). A response that isn't a success (a presigned GET that 403s,
 * say) rejects and writes no file.
 */
export default async function downloadAssetFileAsync<T>(
  { filename }: Pick<AssetRecord, 'filename'>,
  downloadUrl: string,
  directory: string,
  { onProgress, signal }: DownloadProgressOptions,
  onDownloaded: (uri: string) => Promise<T> | T,
): Promise<T> {
  const cancelled = () => cancelledError(`Downloading ${filename} was cancelled`);

  await whenAppActiveAsync(signal);
  if (signal.aborted) throw cancelled();

  const task = File.createDownloadTask(downloadUrl, new File(`${directory}${filename}`), {
    onProgress: (progress) => reportShare(progress, onProgress),
    signal,
    deferBackgroundSessionCompletion: true,
  });

  let file: File | null;
  try {
    file = await task.downloadAsync();
  } catch (error) {
    // However the native side ends a cancelled download, it's the Cancel.
    if (signal.aborted || task.state === 'cancelled') throw cancelled();
    throw new Error(`Downloading ${filename} failed: ${(error as Error).message}`, { cause: error });
  }

  try {
    // Only a pause resolves no file, and nothing pauses these tasks.
    if (!file) throw new Error(`Downloading ${filename} paused`);
    if (signal.aborted) throw cancelled();
    return await onDownloaded(file.uri);
  } finally {
    // Every landed download is acknowledged, after a Cancel too. A failed acknowledgment only makes
    // iOS wait out its deadline before it suspends the app again; nothing stored depends on it.
    if (file) task.acknowledgeBackgroundCompletionAsync().catch((error) => console.warn(error));
  }
}

function reportShare(progress: DownloadProgress, onProgress: (share: number) => void) {
  // expo-modules-core hands the native task's Int64 byte counts to JS as BigInts, though
  // DownloadProgress types them as numbers.
  const bytesWritten = Number(progress.bytesWritten);
  const totalBytes = Number(progress.totalBytes);
  // The total is unknown (0 or less) when the response has no Content-Length.
  if (totalBytes > 0) onProgress(bytesWritten / totalBytes);
}
