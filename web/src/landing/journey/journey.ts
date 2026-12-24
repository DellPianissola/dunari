import { readTheme, watchTheme } from '../theme';
import { wireControls } from './controls';
import { cellAt, walkerAt } from './figures';
import { freshTrail, tread } from './footprints';
import { clamp, type Heading, headingOf } from './math';
import { type Elements, findElements, pageOf } from './page';
import { lightAt } from './palette';
import { paintScene, sizeCanvas } from './picture';
import { hangPostcards } from './postcards';
import { planRoute, type StopKey, type View } from './route';
import { turnWorm } from './sandworm';
import { shapeTerrain } from './terrain';

const CATCH_UP = 7;
const SETTLE = 9;
const LONGEST_FRAME = 0.05;
const RESTING_FRAME_MS = 30;

const viewOf = ({ clientWidth, clientHeight }: HTMLElement): View => ({
  width: clientWidth,
  height: clientHeight,
});

function whileVisible(stage: HTMLElement, tick: (now: number) => void): void {
  let frame = 0;
  let onScreen = true;
  const loop = (now: number) => {
    tick(now);
    frame = requestAnimationFrame(loop);
  };
  const run = () => {
    cancelAnimationFrame(frame);
    if (onScreen && !document.hidden) frame = requestAnimationFrame(loop);
  };
  new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    run();
  }).observe(stage);
  document.addEventListener('visibilitychange', run);
}

function travel(elements: Elements): void {
  const { track, stage, canvas, world, pen } = elements;
  document.documentElement.dataset.journey = '';

  const page = pageOf(elements);
  let route = planRoute(viewOf(stage));
  let terrain = shapeTerrain(route);
  let theme = readTheme();
  let facing: Heading = 1;
  let wormHeading: Heading = 1;
  let pace = 0;
  let previous = 0;

  const wanted = () => clamp(window.scrollY - track.offsetTop, 0, route.length);
  const travelTo = (stop: StopKey, behavior: ScrollBehavior) =>
    window.scrollTo({
      top: track.offsetTop + route.stops[stop].scroll,
      behavior,
    });
  const settle = () => {
    track.style.height = `${route.length + route.view.height}px`;
    sizeCanvas(canvas, pen, route.view);
    page.place(route);
  };

  settle();
  const arrival = page.stopFor(window.location.hash);
  if (arrival) travelTo(arrival, 'instant');
  let shown = wanted();
  let trail = freshTrail(cellAt(route, shown), facing);

  const resize = () => {
    const view = viewOf(stage);
    const { width, height } = route.view;
    if (width === view.width && height === view.height) return;
    const progress = wanted() / route.length;
    route = planRoute(view);
    terrain = shapeTerrain(route);
    settle();
    window.scrollTo(0, track.offsetTop + progress * route.length);
    shown = wanted();
    trail = freshTrail(cellAt(route, shown), facing);
  };

  const tick = (now: number) => {
    const goal = wanted();
    const resting = goal === shown && pace < 0.01;
    if (resting && now - previous < RESTING_FRAME_MS) return;
    const elapsed = Math.min((now - previous) / 1000, LONGEST_FRAME);
    previous = now;
    const move = (goal - shown) * (1 - Math.exp(-elapsed * CATCH_UP));
    if (Math.abs(move) > 0.4) facing = headingOf(move);
    wormHeading = turnWorm(route, shown, wormHeading, facing);
    const speed = walkerAt(route, shown + move) - walkerAt(route, shown);
    const wish = clamp(Math.abs(speed) / 1.2);
    pace += (wish - pace) * (1 - Math.exp(-elapsed * SETTLE));
    shown = Math.abs(goal - shown) < 0.2 ? goal : shown + move;
    trail = tread(trail, cellAt(route, shown));
    paintScene({
      pen,
      route,
      terrain,
      scroll: shown,
      camera: route.camera(shown),
      light: lightAt(route, shown, theme),
      theme,
      time: now / 1000,
      gait: { pace, facing, trail, wormHeading },
    });
    page.follow(route, shown);
  };

  wireControls(stage, world, { stopFor: page.stopFor, travelTo });
  watchTheme(() => {
    theme = readTheme();
  });
  new ResizeObserver(resize).observe(stage);
  whileVisible(stage, tick);
}

export function startJourney(): void {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    hangPostcards();
    return;
  }
  const elements = findElements();
  if (elements) travel(elements);
}
