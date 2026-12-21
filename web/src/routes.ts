import { type MouseEvent, useEffect, useSyncExternalStore } from 'react';
import { GOAL_TEXTS } from '@dunari/core/lib/goals';
import { type ScreenKey, SCREENS } from '@dunari/core/lib/screens';

export const PATHS = {
  month: '/',
  entries: '/lancamentos',
  year: '/ano',
  goals: '/metas',
  signIn: '/entrar',
  signUp: '/cadastro',
} as const;

export type WebScreen = ScreenKey | 'goals';

export const WEB_SCREENS: { key: WebScreen; label: string }[] = [
  ...SCREENS,
  { key: 'goals', label: GOAL_TEXTS.screen },
];

export const SCREEN_PATHS: Record<WebScreen, string> = {
  month: PATHS.month,
  entries: PATHS.entries,
  year: PATHS.year,
  goals: PATHS.goals,
};

export interface RouteState {
  from?: string;
}

const AUTH_PATHS: string[] = [PATHS.signIn, PATHS.signUp];
const CHANGED = 'dunari:navigate';

function subscribe(listener: () => void): () => void {
  window.addEventListener('popstate', listener);
  window.addEventListener(CHANGED, listener);
  return () => {
    window.removeEventListener('popstate', listener);
    window.removeEventListener(CHANGED, listener);
  };
}

function routeState(): RouteState {
  return (window.history.state as RouteState | null) ?? {};
}

function withoutTrailingSlash(path: string): string {
  return path.replace(/\/+$/, '') || PATHS.month;
}

export function screenAt(path: string): WebScreen | null {
  const match = (Object.keys(SCREEN_PATHS) as WebScreen[]).find(
    (key) => SCREEN_PATHS[key] === path,
  );
  return match ?? null;
}

export function destination(): string {
  const { from } = routeState();
  return from && screenAt(from) ? from : PATHS.month;
}

export function resolvePath(path: string, signedIn: boolean): string {
  const clean = withoutTrailingSlash(path);
  if (signedIn) return screenAt(clean) ? clean : destination();
  return AUTH_PATHS.includes(clean) ? clean : PATHS.signIn;
}

export function navigate(path: string, state: RouteState = {}): void {
  const kept = AUTH_PATHS.includes(path) ? { from: routeState().from } : {};
  window.history.pushState({ ...kept, ...state }, '', path);
  window.scrollTo(0, 0);
  window.dispatchEvent(new Event(CHANGED));
}

export function redirect(path: string, state: RouteState = {}): void {
  window.history.replaceState(state, '', path);
  window.dispatchEvent(new Event(CHANGED));
}

export function isPlainClick(event: MouseEvent): boolean {
  return (
    event.button === 0 &&
    !event.defaultPrevented &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey
  );
}

export function usePath(): string {
  return useSyncExternalStore(subscribe, () => window.location.pathname);
}

export function useRoute(signedIn: boolean | null): string {
  const path = usePath();
  const route = signedIn === null ? path : resolvePath(path, signedIn);

  useEffect(() => {
    if (route === path) return;
    const from = withoutTrailingSlash(path);
    redirect(route, !signedIn && screenAt(from) ? { from } : {});
  }, [route, path, signedIn]);

  return route;
}
