import { between, type Heading, mix, remember, scatter, smooth } from './math';
import { blend, DEEP, SAND, WORM } from './palette';
import type { Point, Route } from './route';
import { disc, type Frame } from './scenery';
import { paintWormBody } from './worm';

const GRAINS = 60;
const CRUMBS = 34;
const WORM_BURIED = 0.05;

const girthOf = ({ compact, view }: Route) =>
  compact
    ? Math.min(view.width * 0.13, view.height * 0.075)
    : view.height * 0.1;

const chamberInSight = (route: Route, scroll: number) =>
  route.camera(scroll).y > route.depth - route.view.height * 0.4;

export function wormInSight(route: Route, scroll: number): boolean {
  const leap = between(scroll, route.leap.from, route.leap.to);
  return (
    chamberInSight(route, scroll) ||
    (leap > WORM_BURIED && leap < 1 - WORM_BURIED)
  );
}

export const turnWorm = (
  route: Route,
  scroll: number,
  worm: Heading,
  facing: Heading,
): Heading => (wormInSight(route, scroll) ? worm : facing);

export function paintBurrow(frame: Frame): void {
  const { pen, route, camera, scroll, time, gait } = frame;
  if (!chamberInSight(route, scroll)) return;
  const { width: w, height: h } = route.view;
  const { from, to } = route.burrow;
  const t = (scroll - from) / (to + w * 0.3 - from);
  const girth = girthOf(route);
  const length = girth * 17;
  const lane = route.depth + h * (route.compact ? 0.86 : 0.8);
  const origin = route.stops.installments.at.x;
  const heading = gait.wormHeading;
  const [start, end] = [-w * 0.1, w * 1.05 + length * 0.55];
  const head =
    origin +
    (heading > 0 ? mix(start, end, t) : w - mix(start, end, 1 - t)) +
    Math.sin(time * 1.1) * girth * 0.12;
  const spot = (behind: number) => {
    const x = head - behind * heading;
    const search = Math.exp(-behind / (girth * 2.5));
    return {
      x: x - camera.x,
      y:
        lane -
        camera.y +
        Math.sin(x / (girth * 2.7)) * girth * 0.42 +
        Math.sin(time * 1.4 + x / (girth * 1.9)) * girth * 0.08 +
        Math.sin(time * 0.9) * girth * 0.16 * search,
    };
  };
  const crawled = (head * heading) / girth;

  pen.fillStyle = blend(SAND, DEEP, 0.5);
  for (let index = 0; index < CRUMBS; index += 1) {
    const life =
      (((crawled * 0.16 + time * 0.12 + scatter(index, 51)) % 1) + 1) % 1;
    const side = index % 2 ? 1 : -1;
    const { x, y } = spot(girth * (life * 5 - 0.7));
    pen.globalAlpha = Math.sin(life * Math.PI) * 0.7;
    disc(
      pen,
      x,
      y + side * girth * (0.95 + scatter(index, 52) * 0.6 * smooth(life)),
      girth * (0.025 + scatter(index, 53) * 0.06),
    );
  }
  pen.globalAlpha = 1;
  paintWormBody(pen, spot, {
    girth,
    length,
    heading,
    travelled: head * heading,
    time,
    gape: 0.45 + Math.sin(time * 1.5) * 0.3,
    tones: WORM,
  });
}

const leapPath = remember((route: Route) => {
  const { leap, ground, view, compact } = route;
  const drop = view.height * 0.5;
  const top = view.height * (compact ? 0.4 : 0.36);
  const points: (Point & { far: number })[] = [];
  let far = 0;
  const add = (x: number, y: number) => {
    const last = points[points.length - 1];
    if (last) far += Math.hypot(x - last.x, y - last.y);
    points.push({ x, y, far });
  };
  const base = ground + drop;
  for (let step = 0; step <= 80; step += 1) {
    const angle = (step / 80) * Math.PI;
    add(
      leap.x - Math.cos(angle) * leap.half,
      base - Math.sin(angle) ** 0.8 * (base - top),
    );
  }
  return {
    length: far,
    at(distance: number): Point {
      const last = points.length - 1;
      if (distance <= 0) return { x: points[0].x, y: points[0].y - distance };
      if (distance >= far)
        return { x: points[last].x, y: points[last].y + distance - far };
      const index = points.findIndex((point) => point.far >= distance);
      const [a, b] = [points[index - 1], points[index]];
      const t = (distance - a.far) / (b.far - a.far);
      return { x: mix(a.x, b.x, t), y: mix(a.y, b.y, t) };
    },
  };
});

export function paintLeap(frame: Frame): void {
  const { pen, route, camera, scroll, light, time, gait } = frame;
  const { from, to, x, half } = route.leap;
  const heading = gait.wormHeading;
  const along = between(scroll, from, to);
  if (along <= 0 || along >= 1) return;
  const t = heading > 0 ? along : 1 - along;
  const path = leapPath(route);
  const girth = girthOf(route) * 0.95;
  const length = girth * 11;
  const head = mix(route.view.height * 0.2, path.length + length, t);
  paintWormBody(
    pen,
    (behind) => {
      const point = path.at(head - behind);
      return {
        x: x + (point.x - x) * heading - camera.x,
        y: point.y - camera.y,
      };
    },
    {
      girth,
      length,
      heading,
      travelled: head,
      time,
      gape: Math.sin(between(head, 0, path.length) * Math.PI),
      tones: WORM,
    },
  );

  const spray = (at: number, since: number) => {
    if (since <= 0 || since >= 1) return;
    pen.fillStyle = light.hour.lit;
    for (let index = 0; index < GRAINS; index += 1) {
      const push = (scatter(index, 21) - 0.5) * girth * 6;
      const height = girth * (1 + scatter(index, 22) * 3.2);
      disc(
        pen,
        at - camera.x + (scatter(index, 24) - 0.5) * girth * 2 + push * since,
        route.ground - camera.y - height * 4 * since * (1 - since) + 8,
        girth * (0.03 + scatter(index, 23) * 0.13) * (1 - since * 0.5),
      );
    }
  };
  const reach = path.length + length;
  spray(x - half * heading, between(t, 0.12, 0.42));
  spray(x + half * heading, between(t, (path.length * 0.76) / reach, 0.95));
}
