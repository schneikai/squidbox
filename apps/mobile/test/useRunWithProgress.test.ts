import { beforeEach, describe, expect, it, vi } from 'vitest';

import { appState } from './helpers/fakeAppState';

const alert = vi.fn();
vi.mock('react-native', async () => ({
  Alert: { alert: (...args: unknown[]) => alert(...args) },
  AppState: (await import('./helpers/fakeAppState')).AppState,
}));
vi.mock('../src/hooks/useHaptics', () => ({ default: () => ({ error: () => {} }) }));
const library = { isOpen: true, closing: new AbortController() };
vi.mock('../src/library/current', () => ({
  libraryClosedSignal: () => library.closing.signal,
  openLibraryId: () => (library.isOpen ? 'library' : null),
}));

// The overlay as the run drives it: what it shows now, and the ready state's buttons.
type Ready = { title: string; actionLabel: string; onAction: () => void; onCancel: () => void };
const overlay = { shown: null as string | null, ready: null as Ready | null, percent: null as number | null };
vi.mock('../src/components/progress-overlay/useProgressOverlay', () => ({
  default: () => ({
    show: () => (overlay.shown = 'progress'),
    showReady: (ready: Ready) => {
      overlay.shown = 'ready';
      overlay.ready = ready;
    },
    hide: () => (overlay.shown = null),
    updateProgress: (percent: number) => (overlay.percent = percent),
  }),
}));

const { default: useRunWithProgress } = await import('../src/components/progress-overlay/useRunWithProgress');
type ProgressOptions = Parameters<Parameters<ReturnType<typeof useRunWithProgress>>[0]>[0];

const READY = { title: 'Ready to share', actionLabel: 'Share' };
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

let runWithProgress: ReturnType<typeof useRunWithProgress>;

// Runs an action that ends when `end` is called (resolving, or rejecting with the error given), or
// rejects with an AbortError once its signal aborts.
function runUntilEnded() {
  let end: (error?: Error) => void = () => {};
  let signal: AbortSignal | null = null;
  let onProgress: ProgressOptions['onProgress'] = () => {};
  const action = (options: ProgressOptions) =>
    new Promise<void>((resolve, reject) => {
      signal = options.signal;
      onProgress = options.onProgress;
      end = (error) => (error ? reject(error) : resolve());
      signal.addEventListener('abort', () => reject(Object.assign(new Error('cancelled'), { name: 'AbortError' })));
    });
  const run = runWithProgress(action, { failureTitle: "Couldn't share", ready: READY });
  return {
    run,
    end: (error?: Error) => end(error),
    signal: () => signal!,
    progress: (done: number, total: number) => onProgress(done, total),
  };
}

describe('useRunWithProgress', () => {
  beforeEach(() => {
    runWithProgress = useRunWithProgress();
    appState.reset();
    alert.mockReset();
    overlay.shown = null;
    overlay.ready = null;
    overlay.percent = null;
    library.isOpen = true;
    library.closing = new AbortController();
  });

  it('an action that finishes while the app is in front hides the overlay and resolves true', async () => {
    const { run, end } = runUntilEnded();
    end();
    await expect(run).resolves.toBe(true);
    expect(overlay.shown).toBeNull();
  });

  it('one that finishes in the background waits in the ready state: true on its action, false on Cancel', async () => {
    for (const [press, result] of [
      ['onAction', true],
      ['onCancel', false],
    ] as const) {
      const { run, end } = runUntilEnded();
      appState.enter('background');
      end();
      await flush();
      expect(overlay.shown).toBe('ready');
      expect(overlay.ready).toMatchObject(READY);

      appState.enter('active');
      overlay.ready![press]();
      await expect(run).resolves.toBe(result);
      expect(overlay.shown).toBeNull();
      expect(alert).not.toHaveBeenCalled();
    }
  });

  it('a failure while in the background alerts only once the app is back', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { run, end } = runUntilEnded();
    appState.enter('background');
    end(new Error('HTTP 403'));
    await flush();
    expect(alert).not.toHaveBeenCalled();

    appState.enter('active');
    await expect(run).resolves.toBe(false);
    expect(alert).toHaveBeenCalledWith("Couldn't share", 'HTTP 403');
  });

  it('closing the library stops the action, and alerts nothing', async () => {
    const { run, signal } = runUntilEnded();
    library.closing.abort();
    await expect(run).resolves.toBe(false);
    expect(signal().aborted).toBe(true);
    expect(overlay.shown).toBeNull();
    expect(alert).not.toHaveBeenCalled();
  });

  it('closing the library ends the ready state with false', async () => {
    const { run, end } = runUntilEnded();
    appState.enter('background');
    end();
    await flush();
    expect(overlay.shown).toBe('ready');

    library.closing.abort();
    await expect(run).resolves.toBe(false);
    expect(overlay.shown).toBeNull();
  });

  it('a failure while in the background alerts nothing when the library closes before the app is back', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { run, end } = runUntilEnded();
    appState.enter('background');
    end(new Error('HTTP 403'));
    await flush();

    library.closing.abort();
    await expect(run).resolves.toBe(false);
    appState.enter('active');
    expect(alert).not.toHaveBeenCalled();
  });

  it('with no library open it runs nothing, alerts nothing and resolves false', async () => {
    library.isOpen = false;
    const action = vi.fn();
    await expect(runWithProgress(action)).resolves.toBe(false);
    expect(action).not.toHaveBeenCalled();
    expect(alert).not.toHaveBeenCalled();
  });

  it('the ring shows the latest progress made while away once the app is back', async () => {
    const { run, end, progress } = runUntilEnded();
    progress(1, 4);
    appState.enter('background');
    progress(3, 4);
    expect(overlay.percent).toBe(25);

    appState.enter('active');
    expect(overlay.percent).toBe(75);
    end();
    await run;
  });
});
