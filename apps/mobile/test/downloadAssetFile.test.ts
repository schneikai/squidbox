import { beforeEach, describe, expect, it, vi } from 'vitest';

import { appState } from './helpers/fakeAppState';

vi.mock('react-native', async () => ({ AppState: (await import('./helpers/fakeAppState')).AppState }));

// A stand-in for expo-file-system's DownloadTask that keeps the rules this code relies on
// (NetworkTasks.ts in expo-file-system 58): cancel() does nothing once the task is `completed`
// (DownloadTask.cancel); an aborted signal rejects the download with an `AbortError` and leaves the
// task `cancelled`, a cancel without one keeps `cancelled` and rejects with the native error
// (_runDownloadOperation's catch); the acknowledgment throws unless the task is
// `completed` (acknowledgeBackgroundCompletionAsync).
type Options = {
  onProgress: (progress: { bytesWritten: unknown; totalBytes: unknown }) => void;
  signal: AbortSignal;
  deferBackgroundSessionCompletion?: boolean;
};
class FakeTask {
  state = 'idle';
  acknowledged = false;
  private settle: { resolve: (uri: string) => void; reject: (error: Error) => void } | null = null;
  constructor(
    readonly uri: string,
    readonly options: Options,
  ) {
    tasks.push(this);
  }
  downloadAsync() {
    this.state = 'active';
    this.options.signal.addEventListener('abort', () => this.cancel(), { once: true });
    return new Promise<{ uri: string }>((resolve, reject) => {
      this.settle = {
        resolve: (uri) => {
          this.state = 'completed';
          resolve({ uri });
        },
        reject: (error) => {
          if (this.options.signal.aborted) {
            this.state = 'cancelled';
            reject(Object.assign(new Error('The operation was aborted.'), { name: 'AbortError' }));
            return;
          }
          if (this.state !== 'cancelled') this.state = 'error';
          reject(error);
        },
      };
    });
  }
  cancel() {
    if (['completed', 'cancelled', 'error'].includes(this.state)) return;
    this.state = 'cancelled';
    this.settle?.reject(new Error('cancelled'));
  }
  land() {
    this.settle?.resolve(this.uri);
  }
  fail(message: string) {
    this.settle?.reject(new Error(message));
  }
  async acknowledgeBackgroundCompletionAsync() {
    if (this.state !== 'completed') throw new Error('Background completion can only be acknowledged after success');
    this.acknowledged = true;
  }
}
const tasks: FakeTask[] = [];
vi.mock('expo-file-system', () => ({
  File: class {
    constructor(readonly uri: string) {}
    static createDownloadTask(_url: string, destination: { uri: string }, options: Options) {
      return new FakeTask(destination.uri, options);
    }
  },
}));

const { default: downloadAssetFileAsync } = await import('../src/utils/cloud-api/assets/downloadAssetFileAsync');

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

function start(onDownloaded: (uri: string) => unknown = (uri) => uri, onProgress = vi.fn()) {
  const controller = new AbortController();
  const download = downloadAssetFileAsync(
    { filename: 'a.jpg' },
    'https://cdn.test/a.jpg',
    'file:///downloads/a/partial/',
    { onProgress, signal: controller.signal },
    onDownloaded,
  );
  download.catch(() => {}); // each test awaits it in its own time
  return { download, controller, onProgress };
}

describe('downloadAssetFileAsync', () => {
  beforeEach(() => {
    tasks.length = 0;
    appState.reset();
  });

  it('starts a background task that defers its completion, and resolves what onDownloaded resolves', async () => {
    const { download } = start((uri) => `used ${uri}`);
    await flush();
    expect(tasks).toHaveLength(1);
    expect(tasks[0].options.deferBackgroundSessionCompletion).toBe(true);
    tasks[0].land();
    await expect(download).resolves.toBe('used file:///downloads/a/partial/a.jpg');
  });

  it('reports the share done as a number when the native task sends BigInts', async () => {
    const { onProgress } = start();
    await flush();
    tasks[0].options.onProgress({ bytesWritten: BigInt(512), totalBytes: BigInt(2048) });
    expect(onProgress).toHaveBeenCalledWith(0.25);
  });

  it('creates no task while the app is in the background, and creates it once the app is back', async () => {
    appState.state = 'background';
    start();
    await flush();
    expect(tasks).toHaveLength(0);

    appState.enter('inactive');
    await flush();
    expect(tasks).toHaveLength(0);

    appState.enter('active');
    await flush();
    expect(tasks).toHaveLength(1);
    expect(appState.listeners.size).toBe(0);
  });

  it('a Cancel while it waits for the app rejects with an AbortError and leaves no listener', async () => {
    appState.state = 'background';
    const { download, controller } = start();
    await flush();
    controller.abort();
    await expect(download).rejects.toMatchObject({ name: 'AbortError' });
    expect(tasks).toHaveLength(0);
    expect(appState.listeners.size).toBe(0);
  });

  it('acknowledges the completion only after onDownloaded ran, also when it throws', async () => {
    let acknowledgedDuringUse: boolean | null = null;
    const { download } = start(() => {
      acknowledgedDuringUse = tasks[0].acknowledged;
      throw new Error('Move failed');
    });
    await flush();
    tasks[0].land();
    await expect(download).rejects.toThrow('Move failed');
    await flush();
    expect(acknowledgedDuringUse).toBe(false);
    expect(tasks[0].acknowledged).toBe(true);
  });

  it('a download that lands after the signal aborted is acknowledged and rejects with an AbortError', async () => {
    const onDownloaded = vi.fn();
    const { download, controller } = start(onDownloaded);
    await flush();
    tasks[0].land();
    controller.abort(); // the Cancel comes as the download lands, before its promise has settled
    await expect(download).rejects.toMatchObject({ name: 'AbortError' });
    await flush();
    expect(onDownloaded).not.toHaveBeenCalled();
    expect(tasks[0].acknowledged).toBe(true);
  });

  it('a failed download is not acknowledged', async () => {
    const { download } = start();
    await flush();
    tasks[0].fail('HTTP 403');
    await expect(download).rejects.toThrow('Downloading a.jpg failed: HTTP 403');
    expect(tasks[0].acknowledged).toBe(false);
  });

  it('a download cancelled other than by its signal (iOS ending it) fails, and is not a Cancel', async () => {
    const { download } = start();
    await flush();
    tasks[0].cancel();
    await expect(download).rejects.toThrow('Downloading a.jpg failed: cancelled');
  });

  it('an aborted signal cancels a pending download, which rejects with an AbortError', async () => {
    const { download, controller } = start();
    await flush();
    controller.abort();
    await expect(download).rejects.toMatchObject({ name: 'AbortError' });
    expect(tasks[0].state).toBe('cancelled');
  });
});
