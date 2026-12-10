import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ProgressAction } from '../src/components/progress-overlay/useRunWithProgress';
import type { AssetFileAsset, AssetFileStatus } from '../src/utils/assets/files/getAssetFileStatusAsync';

const alert = vi.fn();
vi.mock('react-native', () => ({ Alert: { alert: (...args: unknown[]) => alert(...args) } }));
vi.mock('../src/providers/cloud/useCloud', () => ({ default: () => ({ isAuthenticated: true }) }));
vi.mock('../src/library/useOpenLibrary', () => ({ default: () => ({ paths: { id: 'abc' } }) }));
const library = { closing: new AbortController() };
vi.mock('../src/library/current', () => ({ libraryClosedSignal: () => library.closing.signal }));
vi.mock('../src/utils/assets/files/deleteStaleDownloadsAsync', () => ({ default: async () => {} }));

// Every file is in the cloud unless a test says otherwise.
const statuses = new Map<string, AssetFileStatus>();
vi.mock('../src/utils/assets/files/getAssetFileStatusAsync', () => ({
  default: async ({ filename }: AssetFileAsset) => statuses.get(filename) ?? 'remote',
}));
vi.mock('../src/utils/assets/files/getAssetFileSourcesAsync', () => ({
  default: async (assets: AssetFileAsset[]) =>
    assets.map(({ filename }) => ({ uri: `https://s3/${filename}`, isRemote: true })),
}));

// The downloads: each waits until the test lands or fails it, and rejects with an AbortError once
// its signal aborts.
type Download = {
  onProgress: (share: number) => void;
  land: () => void;
  fail: (error: Error) => void;
  signal: AbortSignal;
};
const downloads = new Map<string, Download>();
const events: string[] = [];
vi.mock('../src/utils/assets/files/fetchAssetFileAsync', () => ({
  default: (
    { filename }: AssetFileAsset,
    _source: unknown,
    { onProgress, signal }: { onProgress: (share: number) => void; signal: AbortSignal },
  ) =>
    new Promise<string>((resolve, reject) => {
      events.push(`start ${filename}`);
      const download = {
        onProgress,
        signal,
        land: () => {
          events.push(`land ${filename}`);
          resolve(`file:///downloads/${filename}`);
        },
        fail: reject,
      };
      downloads.set(filename, download);
      signal.addEventListener('abort', () => reject(Object.assign(new Error('cancelled'), { name: 'AbortError' })));
    }),
}));

// The overlay's run, passed through: the ring's reports, the Cancel, and how the action ended.
const overlay = { cancel: new AbortController(), reports: [] as number[][], error: null as unknown };
vi.mock('../src/components/progress-overlay/useRunWithProgress', () => ({
  default: () => async (action: ProgressAction) => {
    try {
      const finished = await action({
        onProgress: (done: number, total: number, current?: number) => {
          overlay.reports.push([done, total, current ?? 0]);
        },
        signal: overlay.cancel.signal,
      });
      return finished !== false;
    } catch (error) {
      overlay.error = error;
      return false;
    }
  },
}));

const { default: useRunWithAssetFiles } = await import('../src/utils/assets/files/useRunWithAssetFiles');

const asset = (filename: string) => ({ filename, isFileSynced: true });
const flush = () => new Promise((resolve) => setImmediate(resolve));
let runWithAssetFiles: ReturnType<typeof useRunWithAssetFiles>;
function run(filenames: string[]) {
  return runWithAssetFiles(filenames.map(asset), { failureTitle: "Couldn't share", countsDone: false });
}

describe('useRunWithAssetFiles', () => {
  beforeEach(() => {
    runWithAssetFiles = useRunWithAssetFiles();
    alert.mockReset();
    library.closing = new AbortController();
    overlay.cancel = new AbortController();
    overlay.reports = [];
    overlay.error = null;
    statuses.clear();
    downloads.clear();
    events.length = 0;
  });
  afterEach(() => vi.useRealTimers());

  it('starts every download before any lands, and resolves the files in the order given', async () => {
    const files = run(['a.jpg', 'b.mov', 'c.jpg']);
    await flush();
    expect(events).toEqual(['start a.jpg', 'start b.mov', 'start c.jpg']);

    for (const filename of ['c.jpg', 'a.jpg', 'b.mov']) downloads.get(filename)!.land();
    expect((await files)!.map(({ asset, uri }) => [asset.filename, uri])).toEqual([
      ['a.jpg', 'file:///downloads/a.jpg'],
      ['b.mov', 'file:///downloads/b.mov'],
      ['c.jpg', 'file:///downloads/c.jpg'],
    ]);
  });

  it('fetches the same asset twice only once', async () => {
    const files = run(['a.jpg', 'b.mov', 'a.jpg']);
    await flush();
    expect(events).toEqual(['start a.jpg', 'start b.mov']);
    for (const download of downloads.values()) download.land();
    expect((await files)!.map(({ asset }) => asset.filename)).toEqual(['a.jpg', 'b.mov']);
  });

  it('one failed download cancels the others, and the run fails with its error', async () => {
    const files = run(['a.jpg', 'b.mov']);
    await flush();
    downloads.get('b.mov')!.fail(new Error('Downloading b.mov failed: HTTP 403'));
    await expect(files).resolves.toBeNull();
    expect(downloads.get('a.jpg')!.signal.aborted).toBe(true);
    expect(overlay.error).toEqual(new Error('Downloading b.mov failed: HTTP 403'));
  });

  it('closing the library cancels the downloads, and the run alerts nothing', async () => {
    const files = run(['a.jpg', 'b.mov']);
    await flush();
    library.closing.abort();
    await expect(files).resolves.toBeNull();
    expect(downloads.get('a.jpg')!.signal.aborted).toBe(true);
    expect(overlay.error).toMatchObject({ name: 'AbortError' });
    expect(alert).not.toHaveBeenCalled();
  });

  it('a run whose library closed after its files landed (before the ready state’s Share) resolves null', async () => {
    const files = run(['a.jpg']);
    await flush();
    downloads.get('a.jpg')!.land();
    library.closing.abort();
    await expect(files).resolves.toBeNull();
  });

  it('an asset that can’t be had alerts why and starts nothing', async () => {
    statuses.set('b.mov', 'notUploaded');
    await expect(run(['a.jpg', 'b.mov'])).resolves.toBeNull();
    expect(alert).toHaveBeenCalledWith('Not uploaded yet', 'Still uploading from your other device.');
    expect(events).toEqual([]);
  });

  it('reports progress at most once per 250 ms while files download, and at once when one lands', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
    const files = run(['a.jpg', 'b.mov']);
    await vi.advanceTimersByTimeAsync(0);
    for (let tick = 1; tick <= 10; tick++) {
      downloads.get('a.jpg')!.onProgress(tick / 20);
      downloads.get('b.mov')!.onProgress(tick / 40);
      await vi.advanceTimersByTimeAsync(50);
    }
    // Events every 50 ms for 500 ms: the first at once, then the latest sum every 250 ms.
    expect(overlay.reports).toEqual([
      [0, 2, 0.05],
      [0, 2, 0.25 + 0.125],
      [0, 2, 0.5 + 0.25],
    ]);

    downloads.get('a.jpg')!.land();
    await vi.advanceTimersByTimeAsync(0);
    expect(overlay.reports.at(-1)).toEqual([1, 2, 0.25]);
    downloads.get('b.mov')!.land();
    await files;
  });
});
