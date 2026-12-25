import { useNavigation, useRoute } from 'expo-router';
import type { NavigationProp, ParamListBase } from 'expo-router/react-navigation';
import { use } from 'react';

import SheetRouteContext, { type SheetRouteValue } from '@/components/sheet-route/SheetRouteContext';

export type SheetRoute = Pick<SheetRouteValue, 'routeKey' | 'close' | 'setOptions'> & { isFirstScreen: boolean };

type Navigation = NavigationProp<ParamListBase>;

/**
 * The sheet this screen is presented in, or `null` outside one: its `routeKey`, `isFirstScreen` when
 * the screen is the sheet itself (a one-screen sheet, or the first screen of a sheet's stack) rather
 * than a step pushed inside it, `close()`, which closes the whole sheet from any of its screens, and
 * `setOptions(options)`, the sheet's own (`gestureEnabled: false` keeps it from being swiped away).
 */
export default function useSheetRoute(): SheetRoute | null {
  const sheet = use(SheetRouteContext);
  const navigation = useNavigation<Navigation>();
  const route = useRoute();
  if (!sheet) return null;
  // The sheet's route itself (a one-screen sheet), or the first screen of the sheet's own stack: the
  // stack the sheet's route holds, whose parent holds the sheet's route. A stack pushed inside a sheet
  // (Edit contact inside the post editor) is a step, and so is its first screen. A screen's place in
  // its stack never changes: nothing below it goes while it stays.
  const isFirstScreen =
    route.key === sheet.routeKey ||
    (navigation.getState()?.routes[0]?.key === route.key &&
      !!navigation
        .getParent()
        ?.getState()
        ?.routes.some((candidate) => candidate.key === sheet.routeKey));
  return { routeKey: sheet.routeKey, isFirstScreen, close: sheet.close, setOptions: sheet.setOptions };
}
