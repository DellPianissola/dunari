import { between, clamp, mix, scatter, TURN } from './math';
import {
  blend,
  travelerTones,
  DEEP,
  companionTones,
  GLOW,
  PAPER,
  SAND,
  WORM,
} from './palette';
import type { Point, Route } from './route';
import { disc, type Frame } from './scenery';
import { heightAt } from './terrain';
import { paintSitting, paintTraveler } from './traveler';
import { paintWormBody } from './worm';

const GRAINS = 60;
const FOOTPRINTS = 14;

const figureSize = ({ compact, view }: Route) =>
  compact
    ? clamp(view.height * 0.1, 56, 110)
    : clamp(view.height * 0.15, 84, 170);

export function walkerAt(route: Route, scroll: number): number {
  const { together } = route.stops;
  const { width, height } = route.view;
  const arriving = between(
    scroll,
    together.scroll - width * 0.6,
    together.scroll + height * 0.5,
  );
  return Math.min(
    route.camera(scroll).x + route.walkerX + arriving * width * 0.4,
    route.camp - figureSize(route) * 0.95,
  );
}

export function paintWalker(frame: Frame): void {
  const { pen, route, terrain, camera, scroll, light, time, gait } = frame;
  const walker = walkerAt(route, scroll);
  const size = figureSize(route);
  const surface = (x: number) => heightAt(terrain.walk, x);

  pen.fillStyle = light.hour.nearShade;
  const step = size * 0.26;
  const latest = Math.floor(walker / step);
  for (let index = 1; index <= FOOTPRINTS; index += 1) {
    const at = (latest - index) * step;
    pen.globalAlpha = 0.32 * (1 - index / FOOTPRINTS);
    pen.beginPath();
    pen.ellipse(
      at - camera.x,
      surface(at) - camera.y + ((latest - index) % 2 ? 4 : 9),
      size * 0.05,
      size * 0.018,
      Math.atan((surface(at + 4) - surface(at - 4)) / 8),
      0,
      TURN,
    );
    pen.fill();
  }
  pen.globalAlpha = 1;

  const foot = surface(walker);
  paintTraveler(
    pen,
    { x: walker - camera.x, y: foot - camera.y + 4 },
    size,
    travelerTones(light),
    {
      walked: walker,
      pace: gait.pace,
      facing: gait.facing,
      time,
      ground: (ahead) => surface(walker + ahead) - foot,
    },
  );
}

export function paintCamp(frame: Frame): void {
  const { pen, route, terrain, camera, time } = frame;
  const x = route.camp - camera.x;
  const { width: w } = route.view;
  if (x < -w * 0.5 || x > w * 1.5) return;
  const y = heightAt(terrain.walk, route.camp) - camera.y + 4;
  const size = figureSize(route);
  const flicker = 1 + Math.sin(time * 9) * 0.05 + Math.sin(time * 23) * 0.03;

  const tent = x + size * (route.compact ? 1.95 : 2.7);
  const span = size * 0.95;
  const canvas = blend(SAND, DEEP, 0.25);
  pen.fillStyle = canvas;
  pen.beginPath();
  pen.moveTo(tent - span, y);
  pen.quadraticCurveTo(tent - span * 0.35, y - span * 0.5, tent, y - span);
  pen.quadraticCurveTo(tent + span * 0.35, y - span * 0.5, tent + span, y);
  pen.fill();
  pen.fillStyle = blend(canvas, DEEP, 0.75);
  pen.beginPath();
  pen.moveTo(tent - span * 0.42, y);
  pen.quadraticCurveTo(
    tent - span * 0.12,
    y - span * 0.42,
    tent - span * 0.06,
    y - span * 0.8,
  );
  pen.quadraticCurveTo(
    tent + span * 0.02,
    y - span * 0.4,
    tent + span * 0.12,
    y,
  );
  pen.fill();

  const reach = size * 2.1 * flicker;
  const glow = pen.createRadialGradient(x, y - 14, 0, x, y - 14, reach);
  glow.addColorStop(0, `${GLOW}77`);
  glow.addColorStop(1, `${GLOW}00`);
  pen.fillStyle = glow;
  pen.fillRect(x - reach, y - 14 - reach, reach * 2, reach * 2);

  paintSitting(
    pen,
    { x: x + size * 0.86, y },
    size * 1.04,
    companionTones,
    time,
  );

  const unit = size / 74;
  pen.strokeStyle = blend(GLOW, DEEP, 0.6);
  pen.lineCap = 'round';
  pen.lineWidth = 5 * unit;
  pen.beginPath();
  pen.moveTo(x - 17 * unit, y);
  pen.lineTo(x + 13 * unit, y - 7 * unit);
  pen.moveTo(x + 17 * unit, y);
  pen.lineTo(x - 13 * unit, y - 7 * unit);
  pen.stroke();
  const flame = (scale: number, fill: string, phase: number) => {
    const s = scale * unit;
    const sway = Math.sin(time * 7 + phase) * 4 * s;
    pen.fillStyle = fill;
    pen.beginPath();
    pen.moveTo(x - 12 * s, y - 5 * unit);
    pen.bezierCurveTo(
      x - 17 * s,
      y - 20 * s,
      x - 2 * s + sway,
      y - 24 * s,
      x + sway,
      y - 46 * s * flicker,
    );
    pen.bezierCurveTo(
      x + 5 * s + sway,
      y - 26 * s,
      x + 18 * s,
      y - 18 * s,
      x + 12 * s,
      y - 5 * unit,
    );
    pen.fill();
  };
  flame(1, GLOW, 0);
  flame(0.66, blend(GLOW, PAPER, 0.5), 2);
  flame(0.36, PAPER, 4);

  pen.fillStyle = GLOW;
  for (let index = 0; index < 9; index += 1) {
    const life = (time * 0.35 + scatter(index, 31)) % 1;
    pen.globalAlpha = 1 - life;
    disc(
      pen,
      x + Math.sin(life * 6 + index) * 14,
      y - 30 * unit - life * 110,
      1.8 * (1 - life * 0.5),
    );
  }
  pen.globalAlpha = 1;
}

const girthOf = ({ compact, view }: Route) =>
  compact
    ? Math.min(view.width * 0.13, view.height * 0.075)
    : view.height * 0.1;

export function paintBurrow(frame: Frame): void {
  const { pen, route, camera, scroll, time } = frame;
  const { width: w, height: h } = route.view;
  const { from, to } = route.burrow;
  const t = between(scroll, from, to + w * 0.3);
  if (t <= 0 || t >= 1 || camera.y < h * 0.4) return;
  const girth = girthOf(route);
  const length = girth * 17;
  const lane = route.depth + h * (route.compact ? 0.86 : 0.8);
  const origin = route.stops.installments.at.x;
  const head = origin + mix(-w * 0.1, w * 1.05 + length * 0.55, t);
  paintWormBody(
    pen,
    (behind) => {
      const x = head - behind;
      return {
        x: x - camera.x,
        y:
          lane -
          camera.y +
          Math.sin(x / (girth * 2.7)) * girth * 0.42 +
          Math.sin(time * 1.6 + x / (girth * 1.9)) * girth * 0.05,
      };
    },
    girth,
    length,
    WORM,
    time,
  );
}

function leapPath(route: Route): { length: number; at(d: number): Point } {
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
    at(distance) {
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
}

const paths = new WeakMap<Route, ReturnType<typeof leapPath>>();

export function paintLeap(frame: Frame): void {
  const { pen, route, camera, scroll, light, time } = frame;
  const { from, to, x, half } = route.leap;
  const t = between(scroll, from, to);
  if (t <= 0 || t >= 1) return;
  const path = paths.get(route) ?? leapPath(route);
  paths.set(route, path);
  const girth = girthOf(route) * 0.95;
  const length = girth * 11;
  const head = mix(route.view.height * 0.2, path.length + length, t);
  paintWormBody(
    pen,
    (behind) => {
      const point = path.at(head - behind);
      return { x: point.x - camera.x, y: point.y - camera.y };
    },
    girth,
    length,
    WORM,
    time,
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
  spray(x - half, between(t, 0.12, 0.42));
  spray(x + half, between(t, (path.length * 0.76) / reach, 0.95));
}
