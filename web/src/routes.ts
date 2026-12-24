import { type MouseEvent, useEffect, useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import { ACCOUNT_LINKS } from '@dunari/core/lib/accountLinks';
import { type ScreenKey, SCREENS } from '@dunari/core/lib/screens';
import { travel } from './motion/travel';

export const PATHS = {
  month: '/',
  entries: '/lancamentos',
  year: '/ano',
  goals: '/metas',
  signIn: '/entrar',
  signUp: '/cadastro',
  forgotPassword: '/recuperar-senha',
  confirmEmail: ACCOUNT_LINKS.confirmEmailPath,
  resetPassword: ACCOUNT_LINKS.resetPasswordPath,
} as const;

export const SCREEN_PATHS: Record<ScreenKey, string> = {
  month: PATHS.month,
  entries: PATHS.entries,
  year: PATHS.year,
  goals: PATHS.goals,
};

export interface RouteState {
  from?: string;
  passwordReset?: boolean;
}

interface Entry extends RouteState {
  index?: number;
}

const AUTH_PATHS: string[] = [PATHS.signIn, PATHS.signUp];
const OPEN_PATHS: string[] = [
  PATHS.forgotPassword,
  PATHS.confirmEmail,
  PATHS.resetPassword,
];
const CHANGED = 'dunari:navigate';

let shown: string | null = null;
let visited = 0;
const scrolls = new Map<number, number>();

function depthOf(path: string): number {
  const screen = screenAt(withoutTrailingSlash(path));
  if (screen) return SCREENS.findIndex(({ key }) => key === screen);
  return OPEN_PATHS.includes(path) ? 1 : 0;
}

function move(path: string, change: () => void): void {
  const from = shown ?? window.location.pathname;
  shown = path;
  // The sign-in card already morphs between these two on its own.
  const same = AUTH_PATHS.includes(from) && AUTH_PATHS.includes(path);
  if (same || from === path) change();
  else travel(depthOf(path) >= depthOf(from), change);
}

function subscribe(listener: () => void): () => void {
  const popped = (event: PopStateEvent) => {
    scrolls.set(visited, window.scrollY);
    visited = entry().index ?? 0;
    const scroll = scrolls.get(visited);
    const change = () => {
      flushSync(listener);
      if (scroll !== undefined) window.scrollTo(0, scroll);
    };
    if (event.hasUAVisualTransition) {
      shown = window.location.pathname;
      change();
    } else move(window.location.pathname, change);
  };
  shown = window.location.pathname;
  visited = entry().index ?? 0;
  window.addEventListener('popstate', popped);
  window.addEventListener(CHANGED, listener);
  return () => {
    window.removeEventListener('popstate', popped);
    window.removeEventListener(CHANGED, listener);
  };
}

function entry(): Entry {
  return (window.history.state as Entry | null) ?? {};
}

function withoutTrailingSlash(path: string): string {
  return path.replace(/\/+$/, '') || PATHS.month;
}

export function screenAt(path: string): ScreenKey | null {
  const match = (Object.keys(SCREEN_PATHS) as ScreenKey[]).find(
    (key) => SCREEN_PATHS[key] === path,
  );
  return match ?? null;
}

export function destination(): string {
  const { from } = entry();
  return from && screenAt(from) ? from : PATHS.month;
}

export function arrivedAfterReset(): boolean {
  return entry().passwordReset === true;
}

export function clearFragment(): void {
  if (!window.location.hash) return;
  const { pathname, search } = window.location;
  window.history.replaceState(window.history.state, '', pathname + search);
}

export function resolvePath(path: string, signedIn: boolean): string {
  const clean = withoutTrailingSlash(path);
  if (OPEN_PATHS.includes(clean)) return clean;
  if (signedIn) return screenAt(clean) ? clean : destination();
  return AUTH_PATHS.includes(clean) ? clean : PATHS.signIn;
}

export function navigate(path: string, state: RouteState = {}): void {
  move(path, () => {
    const kept = screenAt(path) ? {} : { from: entry().from };
    scrolls.set(visited, window.scrollY);
    visited += 1;
    window.history.pushState({ ...kept, ...state, index: visited }, '', path);
    window.scrollTo(0, 0);
    window.dispatchEvent(new Event(CHANGED));
  });
}

export function redirect(path: string, state: RouteState = {}): void {
  shown = path;
  const { index } = entry();
  window.history.replaceState(
    index === undefined ? state : { ...state, index },
    '',
    path,
  );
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
    const fragment = OPEN_PATHS.includes(route) ? window.location.hash : '';
    redirect(route + fragment, !signedIn && screenAt(from) ? { from } : {});
  }, [route, path, signedIn]);

  return route;
}
