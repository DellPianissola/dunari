import {
  MARK_BANDS,
  MARK_DISCS,
  MARK_OUTLINE,
  MARK_VIEWBOX,
  markFills,
} from '../../../../brand/mark';
import type { ThemeName } from '../../../../brand/theme';
import { between, clamp, mix, scatter, smooth, TURN } from './math';
import { type Light, markDeep, pageColor, SAND, SOIL, PAPER } from './palette';
import type { Point, Route } from './route';
import type { Ridge, Terrain } from './terrain';

export interface Frame {
  pen: CanvasRenderingContext2D;
  route: Route;
  terrain: Terrain;
  scroll: number;
  camera: Point;
  light: Light;
  theme: ThemeName;
  time: number;
  gait: { pace: number; facing: number };
}

export const FLOODED = 0.24;
const STARS = 170;
const GRAINS = 46;
const BURIED = 40;

export function disc(
  pen: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
): void {
  pen.beginPath();
  pen.arc(x, y, Math.max(0, radius), 0, TURN);
  pen.fill();
}

export function paintSky({ pen, route, camera, light, time }: Frame): void {
  const { width: w, height: h } = route.view;
  const { hour, night: dark, dusk } = light;
  const sky = pen.createLinearGradient(0, 0, 0, h * 0.76);
  sky.addColorStop(0, hour.skyTop);
  sky.addColorStop(0.5, hour.skyMiddle);
  sky.addColorStop(1, hour.skyBottom);
  pen.fillStyle = sky;
  pen.fillRect(0, 0, w, h);

  const seen = Math.max(dark, dusk * 0.3);
  if (seen > 0.01) {
    pen.fillStyle = PAPER;
    for (let index = 0; index < STARS; index += 1) {
      const span = w * 1.1;
      const drift = scatter(index, 1) * span - camera.x * 0.02;
      const x = ((drift % span) + span) % span;
      const y = scatter(index, 2) * h * 1.7 - h * 0.9;
      if (y < 0 || y > h) continue;
      const twinkle = 0.65 + 0.35 * Math.sin(time * 1.4 + index * 2.1);
      pen.globalAlpha = seen * twinkle * (0.35 + scatter(index, 3) * 0.65);
      disc(pen, x, y, 0.6 + scatter(index, 4) ** 3 * 1.7);
    }
    pen.globalAlpha = 1;
  }

  const unit = Math.min(w, h);
  const { month, together } = route.stops;
  const { compact } = route;
  const surface = route.leap.x - w * 0.8;
  const x = camera.x;
  const climb = smooth(between(x, w * 0.4, month.at.x + w * 0.8));
  const low = x > surface;
  const turn = between(x, together.at.x - w * 1.1, together.at.x - w * 0.05);
  const night = turn > 0.5;
  const set = smooth(clamp(turn * 2));
  const rise = smooth(clamp(turn * 2 - 1));
  const sunX = night ? (compact ? 0.86 : 0.47) : low ? 0.6 : 0.8;
  const sunY = night
    ? mix(1, compact ? 0.66 : 0.52, rise)
    : low
      ? mix(0.6, 1, set)
      : mix(0.58, 0.5, climb);
  const radius = unit * (night ? 0.065 : low ? 0.22 : 0.15);

  pen.fillStyle = hour.moon;
  disc(pen, w * sunX + radius * 1.6, h * sunY - radius * 0.85, radius * 0.32);
  pen.fillStyle = hour.sun;
  disc(pen, w * sunX, h * sunY, radius);
}

function trace(
  pen: CanvasRenderingContext2D,
  points: Point[],
  first: number,
  last: number,
): void {
  for (let index = first; index < last; index += 1) {
    const a = points[index];
    const b = points[index + 1];
    const third = (b.x - a.x) / 3;
    pen.bezierCurveTo(a.x + third, a.y, b.x - third, b.y, b.x, b.y);
  }
}

function paintRidge(
  { pen, route }: Frame,
  { points, crests }: Ridge,
  offset: Point,
  lit: string,
  shade: string,
): void {
  const { width: w, height: h } = route.view;
  let first = points.findIndex((point) => point.x + offset.x > -20);
  if (first < 0) return;
  first = Math.max(0, first - 2);
  let last = first;
  while (last < points.length - 1 && points[last].x + offset.x < w + 20)
    last += 1;
  last = Math.min(points.length - 1, last + 1);

  pen.save();
  pen.translate(offset.x, offset.y);
  pen.fillStyle = lit;
  pen.beginPath();
  pen.moveTo(points[first].x, points[first].y);
  trace(pen, points, first, last);
  pen.lineTo(points[last].x, h * 3 - Math.min(0, offset.y));
  pen.lineTo(points[first].x, h * 3 - Math.min(0, offset.y));
  pen.fill();

  pen.fillStyle = shade;
  for (const index of crests) {
    if (index < first || index >= last) continue;
    const peak = points[index];
    const foot = points[index + 1];
    const run = foot.x - peak.x;
    const drop = foot.y - peak.y;
    pen.beginPath();
    pen.moveTo(peak.x, peak.y);
    trace(pen, points, index, index + 1);
    pen.bezierCurveTo(
      foot.x - run * 0.34,
      foot.y + Math.min(drop * 0.5, 22),
      peak.x + run * 0.42,
      peak.y + drop * 0.98,
      peak.x + run * 0.2,
      peak.y + drop * 0.55,
    );
    pen.quadraticCurveTo(
      peak.x + run * 0.1,
      peak.y + drop * 0.2,
      peak.x,
      peak.y,
    );
    pen.fill();
  }
  pen.restore();
}

export function paintBackDunes(frame: Frame): void {
  const { terrain, camera, light } = frame;
  const { hour } = light;
  paintRidge(
    frame,
    terrain.far,
    { x: -camera.x * 0.14, y: -camera.y * 0.4 },
    hour.far,
    hour.far,
  );
  paintRidge(
    frame,
    terrain.middle,
    { x: -camera.x * 0.38, y: -camera.y * 0.6 },
    hour.middle,
    hour.middle,
  );
}

export function paintWalkDune(frame: Frame): void {
  const { pen, route, terrain, camera, light } = frame;
  const { width: w, height: h } = route.view;
  const { lit, shade } = light.hour;
  paintRidge(frame, terrain.walk, { x: -camera.x, y: -camera.y }, lit, shade);
  if (camera.y <= 0) return;

  SOIL.forEach((soil, layer) => {
    const depth = route.ground + h * (0.3 + layer * 0.19) - camera.y;
    if (depth > h) return;
    pen.fillStyle = soil;
    pen.beginPath();
    pen.moveTo(0, h);
    for (let x = 0; x <= w + 24; x += 24) {
      const at = x + camera.x;
      const wave =
        Math.sin(at / (190 + layer * 40) + layer) * 13 +
        Math.sin(at / 83 + layer * 2) * 5;
      pen.lineTo(x, depth + wave);
    }
    pen.lineTo(w + 24, h);
    pen.fill();
  });

  const { at } = route.stops.installments;
  for (let index = 0; index < BURIED; index += 1) {
    const x = at.x - w * 0.7 + scatter(index, 6) * w * 3 - camera.x;
    const lane = scatter(index, 7);
    const y =
      route.ground +
      h * (lane < 0.35 ? 0.3 + lane * 0.8 : 0.72 + lane * 0.85) -
      camera.y;
    if (x < -40 || x > w + 40 || y < -40 || y > h + 40) continue;
    const size = 3 + scatter(index, 8) * 7;
    pen.fillStyle = SAND;
    pen.globalAlpha = 0.16;
    pen.beginPath();
    pen.ellipse(x, y, size * 1.5, size, scatter(index, 9) * 3, 0, TURN);
    pen.fill();
    pen.globalAlpha = 1;
  }
}

export function paintNearDune(frame: Frame): void {
  const { terrain, camera, light } = frame;
  if (camera.y > 0) return;
  paintRidge(
    frame,
    terrain.near,
    { x: -camera.x * 1.4, y: -camera.y * 1.5 },
    light.hour.near,
    light.hour.nearShade,
  );
}

export function paintWind({ pen, route, camera, light, time }: Frame): void {
  const { width: w, height: h } = route.view;
  const fade = 1 - clamp(Math.abs(camera.y) / (h * 0.5));
  if (fade <= 0) return;
  pen.strokeStyle = light.night > 0.5 ? SAND : light.hour.shade;
  pen.lineCap = 'round';
  for (let index = 0; index < GRAINS; index += 1) {
    const speed = 50 + scatter(index, 12) * 130;
    const span = w + 160;
    const travel =
      scatter(index, 13) * span + time * speed - camera.x * (0.8 + speed / 300);
    const x = (((travel % span) + span) % span) - 80;
    const y =
      route.ground -
      h * 0.16 +
      scatter(index, 14) * h * 0.26 +
      Math.sin(time * 1.3 + index) * 7 -
      camera.y;
    pen.globalAlpha = fade * (0.12 + scatter(index, 15) * 0.3);
    pen.lineWidth = 1 + scatter(index, 16);
    pen.beginPath();
    pen.moveTo(x, y);
    pen.lineTo(x + 5 + speed / 9, y - 1);
    pen.stroke();
  }
  pen.globalAlpha = 1;
}

let outline: Path2D | null = null;
let bands: { tone: (typeof MARK_BANDS)[number]['tone']; path: Path2D }[] = [];

export function paintDawn({ pen, route, scroll, theme }: Frame): void {
  const { from, to } = route.dawn;
  const t = between(scroll, from, to);
  if (t <= 0) return;
  const { width: w, height: h } = route.view;
  const fills = markFills(markDeep(theme));
  const flood = smooth(between(t, 0, FLOODED));
  if (flood < 1) {
    pen.fillStyle = fills.sky;
    pen.beginPath();
    pen.ellipse(w / 2, h * 1.1, w * 1.3 * flood, h * 1.5 * flood, 0, 0, TURN);
    pen.fill();
    return;
  }

  if (!outline) {
    outline = new Path2D(MARK_OUTLINE);
    bands = MARK_BANDS.map(({ tone, d }) => ({ tone, path: new Path2D(d) }));
  }
  const pull = smooth(between(t, FLOODED, 0.82));
  const { compact } = route;
  const closest = Math.max(w / 24, h / 24);
  const settled = compact
    ? Math.min(w * 0.5, h * 0.3)
    : Math.min(w * 0.34, h * 0.56);
  const scale = closest * (settled / MARK_VIEWBOX.height / closest) ** pull;
  const target = compact
    ? { x: w / 2, y: h * 0.3 }
    : { x: w * 0.72, y: h * 0.52 };

  pen.fillStyle = pageColor(theme);
  pen.fillRect(0, 0, w, h);
  pen.save();
  pen.translate(mix(w / 2, target.x, pull), mix(h / 2, target.y, pull));
  pen.scale(scale, scale);
  pen.translate(
    -mix(20, MARK_VIEWBOX.width / 2, pull),
    -mix(18, MARK_VIEWBOX.height / 2, pull),
  );
  pen.clip(outline);
  for (const { tone, path } of bands) {
    pen.fillStyle = fills[tone];
    pen.fill(path);
  }
  for (const { tone, cx, cy, r, ring } of MARK_DISCS) {
    pen.fillStyle = fills[tone];
    disc(pen, cx, cy, r);
    if (ring) {
      pen.strokeStyle = fills.sky;
      pen.lineWidth = ring;
      pen.stroke();
    }
  }
  pen.restore();
}
