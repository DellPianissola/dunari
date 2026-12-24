import { flushSync } from 'react-dom';
import { MOTION_ALLOWED } from './flip';

let latest: ViewTransition | null = null;

export function travel(forward: boolean, change: () => void): void {
  const animated =
    typeof document.startViewTransition === 'function' &&
    !document.hidden &&
    window.matchMedia(MOTION_ALLOWED).matches;
  if (!animated) {
    change();
    return;
  }
  const { dataset } = document.documentElement;
  dataset.travel = forward ? 'forward' : 'back';
  const transition = document.startViewTransition(() => flushSync(change));
  latest = transition;
  transition.ready.catch(() => undefined);
  void transition.finished.finally(() => {
    if (latest === transition) delete dataset.travel;
  });
}
