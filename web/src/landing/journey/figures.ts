import { wear } from './footprints';
import { between, clamp, scatter, TURN } from './math';
import { blend, travelerTones, DEEP, GLOW, PAPER, SAND } from './palette';
import type { Route } from './route';
import { disc, type Frame } from './scenery';
import { heightAt } from './terrain';
import {
  GUIDE_TONES,
  paintSitting,
  paintTraveler,
} from '../../../../brand/traveler';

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

const strideOf = (route: Route) => figureSize(route) * 0.26;

export const cellAt = (route: Route, scroll: number) =>
  Math.round(walkerAt(route, scroll) / strideOf(route));

export function paintWalker(frame: Frame): void {
  const { pen, route, terrain, camera, scroll, light, time, gait } = frame;
  const walker = walkerAt(route, scroll);
  const size = figureSize(route);
  const surface = (x: number) => heightAt(terrain.walk, x);

  pen.fillStyle = light.hour.nearShade;
  const stride = strideOf(route);
  const { prints } = gait.trail;
  prints.forEach((print, index) => {
    const at = print * stride;
    pen.globalAlpha = 0.32 * wear(prints.length - 1 - index);
    pen.beginPath();
    pen.ellipse(
      at - camera.x,
      surface(at) - camera.y + (print % 2 ? 4 : 9),
      size * 0.05,
      size * 0.018,
      Math.atan((surface(at + 4) - surface(at - 4)) / 8),
      0,
      TURN,
    );
    pen.fill();
  });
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
    GUIDE_TONES.light,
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
