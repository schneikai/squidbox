import { beforeEach, describe, expect, it, vi } from 'vitest';

import { appState } from './helpers/fakeAppState';

const alert = vi.fn();
vi.mock('react-native', async () => ({
  Alert: { alert: (...args: unknown[]) => alert(...args) },
  AppState: (await import('./helpers/fakeAppState')).AppState,
}));
vi.mock('../src/hooks/useHaptics', () => ({ default: () => ({ error: () => {} }) }));

// The overlay as the run drives it: what it shows now, and the ready state's buttons.
type Ready = { title: string; actionLabel: string; onAction: () => void; onCancel: () => void };
const overlay = { shown: null as string | null, ready: null as Ready | null };
vi.mock('../src/components/progress-overlay/useProgressOverlay', () => ({
  default: () => ({
    show: () => (overlay.shown = 'progress'),
    showReady: (ready: Ready) => {
      overlay.shown = 'ready';
      overlay.ready = ready;
    },
    hide: () => (overlay.shown = null),
    updateProgress: () => {},
  }),
}));

const { default: useRunWithProgress } = await import('../src/components/progress-overlay/useRunWithProgress');

const READY = { title: 'Ready to share', actionLabel: 'Share' };
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

let runWithProgress: ReturnType<typeof useRunWithProgress>;

// Runs an action that ends when `end` is called (resolving, or rejecting with the error given).
function runUntilEnded() {
  let end: (error?: Error) => void = () => {};
  const action = () => new Promise<void>((resolve, reject) => (end = (error) => (error ? reject(error) : resolve())));
  const run = runWithProgress(action, { failureTitle: "Couldn't share", ready: READY });
  return { run, end: (error?: Error) => end(error) };
}

describe('useRunWithProgress', () => {
  beforeEach(() => {
    runWithProgress = useRunWithProgress();
    appState.reset();
    alert.mockReset();
    overlay.shown = null;
    overlay.ready = null;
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
});
