import type { NativeStackNavigationProp } from 'expo-router';
import type { NavigationProp, ParamListBase, Route } from 'expo-router/react-navigation';

type Screen = Pick<NavigationProp<ParamListBase>, 'getParent'> & { getState: () => { key: string } | undefined };
type Stack = Pick<NativeStackNavigationProp<ParamListBase>, 'getState' | 'pop'>;

/**
 * How a screen of a nested stack (a sheet, or a stack pushed inside one) leaves together with the
 * route right under its stack's route, when `isBelow` says that route goes too: one pop of the stack
 * that holds them both, so the route under it never comes back. Otherwise undefined: the screen goes
 * back as it came. `screen` is the screen's navigation; its stack's route is found in the parent's
 * routes by the stack's state key. Without a parent it, too, is undefined, so it never throws.
 */
export default function popWithRouteBelow(
  screen: Screen,
  isBelow: (route: Route<string>) => boolean,
): (() => void) | undefined {
  const parent = screen.getParent<Stack | undefined>();
  const parentState = parent?.getState();
  const own = screen.getState()?.key;
  if (!parent || !parentState || !own) return undefined;
  const index = parentState.routes.findIndex((route) => route.state?.key === own);
  const below = index > 0 ? parentState.routes[index - 1] : undefined;
  if (!below || !isBelow(below)) return undefined;
  return () => parent.pop(2);
}
