import { clamp, type Heading, mix, scatter, smooth, TURN } from './math';
import type { Point } from './route';

const SPACING = 0.07;
const RING = 0.36;
const SQUEEZE = 1.5;
const TEETH = [
  { count: 30, from: 0.8, reach: 0.34 },
  { count: 24, from: 0.58, reach: 0.28 },
  { count: 16, from: 0.38, reach: 0.2 },
];

export interface WormTones {
  hide: string;
  light: string;
  shade: string;
  groove: string;
  lip: string;
  throat: string;
  gullet: string;
  tooth: string;
}

type Pen = CanvasRenderingContext2D;

interface WormPose {
  girth: number;
  length: number;
  heading: Heading;
  travelled: number;
  time: number;
  gape: number;
  tones: WormTones;
}

interface Slice extends Point {
  nx: number;
  ny: number;
  radius: number;
}

function slices(
  spot: (behind: number) => Point,
  { girth, length, heading, travelled, time }: WormPose,
): Slice[] {
  const step = girth * SPACING;
  const count = Math.ceil(length / step);
  const crawl = (travelled / girth) * 0.5 + time * 1.3;
  const wave = (back: number) => back / (girth * SQUEEZE) - crawl;
  const points = Array.from({ length: count + 1 }, (_, index) => {
    const back = index * step;
    const squeeze = Math.sin(wave(back)) * Math.min(1, back / (girth * 3));
    const { x, y } = spot(back + squeeze * girth * 0.3);
    return { x: x * heading, y };
  });
  return points.map((point, index) => {
    const ahead = points[Math.max(0, index - 2)];
    const behind = points[Math.min(count, index + 2)];
    const dx = ahead.x - behind.x;
    const dy = ahead.y - behind.y;
    const size = Math.hypot(dx, dy) || 1;
    const back = index * step;
    const tail = smooth(Math.min(1, (length - back) / (length * 0.6)));
    const tip = Math.sqrt(clamp((length - back) / (girth * 0.5)));
    const near = Math.min(1, back / (girth * 2.6));
    const neck = 0.86 + 0.14 * near + 0.16 * Math.sin(near * Math.PI);
    const swell = 1 - Math.cos(wave(back)) * 0.06 * near;
    const ring = Math.abs(Math.sin((back / (girth * RING)) * (Math.PI / 2)));
    return {
      ...point,
      nx: -dy / size,
      ny: dx / size,
      radius:
        girth *
        mix(0.12, 1, tail) *
        tip *
        neck *
        swell *
        (0.965 + 0.035 * ring),
    };
  });
}

function strip(pen: Pen, body: Slice[], from: number, to: number): void {
  pen.beginPath();
  for (const { x, y, nx, ny, radius } of body)
    pen.lineTo(x + nx * radius * from, y + ny * radius * from);
  for (let index = body.length - 1; index >= 0; index -= 1) {
    const { x, y, nx, ny, radius } = body[index];
    pen.lineTo(x + nx * radius * to, y + ny * radius * to);
  }
  pen.fill();
}

function band(pen: Pen, slice: Slice, bulge: number): void {
  const { x, y, nx, ny, radius } = slice;
  const tx = -ny * bulge * radius;
  const ty = nx * bulge * radius;
  pen.moveTo(x - nx * radius, y - ny * radius);
  pen.bezierCurveTo(
    x - nx * radius * 0.55 + tx,
    y - ny * radius * 0.55 + ty,
    x + nx * radius * 0.55 + tx,
    y + ny * radius * 0.55 + ty,
    x + nx * radius,
    y + ny * radius,
  );
}

function maw(pen: Pen, front: Slice, { girth, gape, tones }: WormPose): void {
  const open = 0.94 + gape * 0.12;
  const depth = 0.44 + gape * 0.1;
  const bite = 1.25 - gape * 0.45;
  pen.save();
  pen.translate(front.x, front.y);
  pen.rotate(Math.atan2(-front.nx, front.ny));
  const oval = (radius: number, shift: number, fill: string) => {
    pen.fillStyle = fill;
    pen.beginPath();
    pen.ellipse(
      girth * shift,
      0,
      girth * radius * depth,
      girth * radius * open,
      0,
      0,
      TURN,
    );
    pen.fill();
  };
  oval(0.9, 0, tones.shade);
  oval(0.9, 0.06, tones.lip);
  oval(0.79, 0.08, tones.throat);
  TEETH.forEach(({ count, from, reach }, row) => {
    const shift = 0.08 - row * 0.06;
    if (row) oval(from, shift, row === 1 ? tones.groove : tones.gullet);
    pen.fillStyle = tones.tooth;
    pen.globalAlpha = 1 - row * 0.3;
    pen.beginPath();
    for (let tooth = 0; tooth < count; tooth += 1) {
      const angle = ((tooth + row * 0.5) / count) * TURN;
      const length = reach * bite * (0.8 + scatter(tooth, 40 + row) * 0.3);
      const width = (TURN / count) * 0.36;
      const spot = (radius: number, turn: number) =>
        [
          girth * (shift + Math.cos(turn) * radius * depth),
          Math.sin(turn) * girth * radius * open,
        ] as const;
      pen.moveTo(...spot(from, angle - width));
      pen.quadraticCurveTo(
        ...spot(from - length * 0.4, angle - width * 0.5),
        ...spot(from - length, angle + width * 0.6),
      );
      pen.quadraticCurveTo(
        ...spot(from - length * 0.4, angle + width * 0.9),
        ...spot(from, angle + width),
      );
    }
    pen.fill();
    pen.globalAlpha = 1;
  });
  oval(0.2, -0.08, tones.gullet);
  pen.restore();
}

export function paintWormBody(
  pen: Pen,
  spot: (behind: number) => Point,
  pose: WormPose,
): void {
  const { girth, heading, tones } = pose;
  const body = slices(spot, pose);
  pen.save();
  pen.scale(heading, 1);
  pen.lineCap = 'butt';
  pen.lineJoin = 'round';
  pen.fillStyle = tones.hide;
  strip(pen, body, -1, 1);
  pen.fillStyle = tones.light;
  strip(pen, body, -0.86, -0.5);
  pen.fillStyle = tones.shade;
  strip(pen, body, 0.3, 1);

  pen.beginPath();
  for (const { x, y, nx, ny, radius } of body)
    pen.lineTo(x - nx * radius, y - ny * radius);
  for (const { x, y, nx, ny, radius } of [...body].reverse())
    pen.lineTo(x + nx * radius, y + ny * radius);
  pen.save();
  pen.clip();
  const every = Math.round(RING / SPACING);
  pen.strokeStyle = tones.groove;
  pen.lineWidth = girth * 0.055;
  pen.beginPath();
  for (let index = every * 2; index < body.length - 1; index += every)
    band(pen, body[index], 0.3);
  pen.stroke();
  pen.strokeStyle = tones.light;
  pen.lineWidth = girth * 0.022;
  pen.beginPath();
  for (let index = every * 2 + 1; index < body.length - 1; index += every) {
    const slice = body[index];
    const { nx, ny, radius } = slice;
    pen.moveTo(slice.x - nx * radius * 0.92, slice.y - ny * radius * 0.92);
    pen.quadraticCurveTo(
      slice.x - nx * radius * 0.45 - ny * radius * 0.24,
      slice.y - ny * radius * 0.45 + nx * radius * 0.24,
      slice.x + nx * radius * 0.1 - ny * radius * 0.23,
      slice.y + ny * radius * 0.1 + nx * radius * 0.23,
    );
  }
  pen.stroke();
  pen.restore();
  maw(pen, body[0], pose);
  pen.restore();
}
