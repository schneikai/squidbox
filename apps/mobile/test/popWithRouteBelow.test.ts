import type { NavigationState } from 'expo-router/react-navigation';
import { describe, expect, it, vi } from 'vitest';

import popWithRouteBelow from '../src/lib/popWithRouteBelow';

// A screen of the nested stack held by route `own` of a parent stack with these routes.
function screenIn(routeNames: string[], own: string) {
  const state: NavigationState = {
    key: 'parent',
    index: routeNames.length - 1,
    routeNames,
    routes: routeNames.map((name) => ({
      key: `${name}-key`,
      name,
      params: { id: '1' },
      state: { key: `${name}-stack` } as NavigationState,
    })),
    type: 'stack',
    stale: false,
    routeKeySeq: 0,
  };
  const parent = { getState: () => state, pop: vi.fn() };
  return {
    parent,
    screen: { getParent: <T>() => parent as T, getState: () => ({ key: `${own}-stack` }) as NavigationState },
  };
}

const isNewPost = (route: { name: string }) => route.name === '(new-post)';

describe('popWithRouteBelow', () => {
  it('pops the screen’s stack and the route under it in one pop of the parent', () => {
    const { parent, screen } = screenIn(['(main)', '(new-post)', '(editor)'], '(editor)');

    popWithRouteBelow(screen, isNewPost)?.();

    expect(parent.pop).toHaveBeenCalledOnce();
    expect(parent.pop).toHaveBeenCalledWith(2);
  });

  it('finds the screen’s own route by its stack, not by the parent’s top route', () => {
    const { screen } = screenIn(['(main)', '(new-post)', '(editor)', '(send)'], '(editor)');

    expect(popWithRouteBelow(screen, isNewPost)).toBeDefined();
  });

  it('leaves the screen as it came when the route under it is another one, or there is none', () => {
    for (const { parent, screen } of [
      screenIn(['(main)', '(editor)'], '(editor)'),
      screenIn(['(editor)'], '(editor)'),
    ]) {
      expect(popWithRouteBelow(screen, isNewPost)).toBeUndefined();
      expect(parent.pop).not.toHaveBeenCalled();
    }
  });

  it('goes back without throwing when the screen has no parent', () => {
    expect(
      popWithRouteBelow({ getParent: <T>() => undefined as T, getState: () => undefined as never }, isNewPost),
    ).toBeUndefined();
  });
});
