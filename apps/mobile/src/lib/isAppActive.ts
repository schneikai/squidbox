import { AppState } from 'react-native';

// Whether Squidbox is in front. 'inactive' (a call coming in, the app switcher, a transition)
// counts as away, so nothing presents (a share sheet, an alert) while iOS is between states.
export default function isAppActive(): boolean {
  return AppState.currentState === 'active';
}
