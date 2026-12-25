// A stand-in for react-native's AppState, for `vi.mock('react-native', …)`: `appState.enter(state)`
// moves the app (to 'background', 'inactive' or 'active') and tells its 'change' listeners.
export const appState = {
  state: 'active',
  listeners: new Set<(state: string) => void>(),
  enter(state: string) {
    appState.state = state;
    for (const listener of [...appState.listeners]) listener(state);
  },
  reset() {
    appState.state = 'active';
    appState.listeners.clear();
  },
};

export const AppState = {
  get currentState() {
    return appState.state;
  },
  addEventListener: (_event: 'change', listener: (state: string) => void) => {
    appState.listeners.add(listener);
    return { remove: () => appState.listeners.delete(listener) };
  },
};
