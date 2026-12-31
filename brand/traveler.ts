import { mixed } from './contrast';
import { SCENES } from './scene';
import { PALETTE, THEMES, type ThemeName } from './theme';

const TURN = Math.PI * 2;
const HEIGHT = 104;
const REACH = 11;
const PLANTED = 0.6;
const STRIDE = (2 * REACH) / PLANTED;
const HEM = -22;
const SCARF_SPEED = 3;

export const MILLISECONDS = 1000;
export const SCARF_PERIOD_SECONDS = TURN / SCARF_SPEED;

export type GuidePart = 'all' | 'body' | 'scarf';

export interface TravelerTones {
  robe: string;
  shade: string;
  trim: string;
  scarf: string;
  scarfShade: string;
  face: string;
  eyes: string;
  leg: string;
}

interface Point {
  x: number;
  y: number;
}

interface Pose {
  walked: number;
  pace: number;
  facing: 1 | -1;
  time: number;
  ground: (ahead: number) => number;
  part?: GuidePart;
}

export interface Pen {
  fillStyle: string | object;
  strokeStyle: string | object;
  lineWidth: number;
  save(): void;
  restore(): void;
  translate(x: number, y: number): void;
  scale(x: number, y: number): void;
  beginPath(): void;
  closePath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  quadraticCurveTo(cx: number, cy: number, x: number, y: number): void;
  bezierCurveTo(
    ax: number,
    ay: number,
    bx: number,
    by: number,
    x: number,
    y: number,
  ): void;
  ellipse(
    x: number,
    y: number,
    radiusX: number,
    radiusY: number,
    rotation: number,
    start: number,
    end: number,
  ): void;
  fill(): void;
  stroke(): void;
  clip(): void;
  fillRect(x: number, y: number, width: number, height: number): void;
}

const toward = (from: string, to: string, share: number) =>
  mixed(to, from, share);

const day: TravelerTones = {
  robe: PALETTE.teal,
  shade: toward(PALETTE.teal, PALETTE.petrol, 0.5),
  trim: toward(PALETTE.copper, PALETTE.sand, 0.55),
  scarf: THEMES.light.accent,
  scarfShade: SCENES.dark.duneShade,
  face: SCENES.light.duneNearShade,
  eyes: PALETTE.ivory,
  leg: SCENES.light.duneNear,
};
const night: TravelerTones = {
  ...day,
  robe: toward(PALETTE.teal, PALETTE.sand, 0.2),
  shade: toward(PALETTE.teal, PALETTE.petrol, 0.25),
  trim: PALETTE.sand,
  scarf: SCENES.light.sun,
  leg: toward(PALETTE.teal, PALETTE.petrol, 0.4),
};
const dusk: TravelerTones = {
  ...day,
  trim: PALETTE.sand,
  scarf: PALETTE.sand,
  scarfShade: toward(PALETTE.sand, PALETTE.petrol, 0.3),
};

export const TRAVELER_TONES = { day, night, dusk };

export const GUIDE_TONES: Record<ThemeName, TravelerTones> = {
  dark: night,
  light: {
    ...night,
    robe: THEMES.light.negative,
    shade: toward(THEMES.light.negative, PALETTE.petrol, 0.4),
  },
};

function footAt(phase: number, pace: number, rest: number): Point {
  const u = phase - Math.floor(phase);
  const planted = u < PLANTED;
  const t = planted ? u / PLANTED : (u - PLANTED) / (1 - PLANTED);
  const x = planted ? REACH - t * 2 * REACH : -REACH + t * 2 * REACH;
  const y = planted ? 0 : -Math.sin(t * Math.PI) * 6;
  return { x: rest + (x - rest) * pace, y: y * pace };
}

function leg(pen: Pen, hip: number, foot: Point): void {
  const knee = { x: (hip + foot.x) / 2 + 3, y: -19 + foot.y * 0.6 };
  pen.beginPath();
  pen.moveTo(hip - 4.5, -36);
  pen.quadraticCurveTo(knee.x - 4, knee.y, foot.x - 2, foot.y);
  pen.lineTo(foot.x + 3.5, foot.y);
  pen.quadraticCurveTo(knee.x + 4, knee.y, hip + 4.5, -36);
  pen.fill();
}

function scarf(
  pen: Pen,
  length: number,
  width: number,
  time: number,
  tones: TravelerTones,
): void {
  const steps = 18;
  const spine = Array.from({ length: steps + 1 }, (_, step) => {
    const t = step / steps;
    return {
      x: -5 - t * length,
      y: -71 + 9 * t + Math.sin(time * SCARF_SPEED - t * 5.2) * 7 * t,
      half: (width / 2) * (0.55 + 0.45 * t),
    };
  });
  const cloth = (from: number, fill: string) => {
    const part = spine.slice(from);
    pen.fillStyle = fill;
    pen.beginPath();
    for (const { x, y, half } of part) pen.lineTo(x, y - half);
    for (const { x, y, half } of [...part].reverse()) pen.lineTo(x, y + half);
    pen.fill();
  };
  cloth(0, tones.scarf);
  cloth(steps - 3, tones.trim);
  cloth(steps - 2, tones.scarfShade);
}

function hood(pen: Pen, tones: TravelerTones, sway: number): void {
  const mantle = (drop: number) => {
    pen.beginPath();
    pen.moveTo(-9, -82);
    pen.bezierCurveTo(-11, -74, -14, -67, -17, -59 + drop + sway);
    pen.quadraticCurveTo(-1, -51 + drop, 14, -60 + drop);
    pen.bezierCurveTo(12, -68, 11, -75, 11, -82);
    pen.fill();
  };
  pen.fillStyle = tones.trim;
  mantle(2.4);
  pen.fillStyle = tones.robe;
  mantle(0);

  pen.save();
  pen.translate(0, -74);
  pen.scale(0.86, 0.96);
  pen.translate(0, 74);
  pen.beginPath();
  pen.moveTo(-10, -76);
  pen.bezierCurveTo(-13, -88, -13, -99, -7, -104);
  pen.bezierCurveTo(2, -106, 12, -103, 13, -94);
  pen.bezierCurveTo(14, -86, 13, -80, 11, -76);
  pen.fill();
  pen.fillStyle = tones.shade;
  pen.beginPath();
  pen.moveTo(-10, -76);
  pen.bezierCurveTo(-13, -88, -13, -99, -7, -104);
  pen.bezierCurveTo(-6, -92, -8, -82, -3, -73);
  pen.fill();

  pen.fillStyle = tones.face;
  pen.beginPath();
  pen.ellipse(6, -88.5, 7, 9, 0.06, 0, TURN);
  pen.fill();
  pen.fillStyle = tones.eyes;
  pen.beginPath();
  pen.ellipse(4.6, -89, 1.5, 1.9, 0, 0, TURN);
  pen.ellipse(9.8, -89, 1.2, 1.9, 0, 0, TURN);
  pen.fill();
  pen.restore();
}

export function paintTraveler(
  pen: Pen,
  at: Point,
  size: number,
  tones: TravelerTones,
  pose: Pose,
): void {
  const { walked, pace, facing, time, ground, part = 'all' } = pose;
  const scale = size / HEIGHT;
  const phase = walked / scale / STRIDE;
  const near = footAt(phase, pace, 5);
  const far = footAt(phase + 0.5, pace, -5);
  for (const foot of [near, far])
    foot.y += ground(foot.x * scale * facing) / scale;
  const alive = part === 'all' ? time : 0;
  const bob =
    Math.cos(phase * 2 * TURN) * pace +
    Math.sin(alive * 1.6) * 0.5 +
    Math.max(near.y, far.y) * 0.4;
  const swing = Math.sin(phase * TURN) * pace * 2;
  const wind = Math.sin(alive * 2.6);

  pen.save();
  pen.translate(at.x, at.y);
  pen.scale(scale * facing, scale);
  if (part !== 'scarf') {
    pen.fillStyle = tones.leg;
    leg(pen, -4, far);
    leg(pen, 4, near);
  }
  pen.translate(0, bob);
  if (part !== 'body') scarf(pen, 52, 10, time, tones);
  if (part === 'scarf') {
    pen.restore();
    return;
  }

  const back = -25 - wind * 1.6 - pace * 2;
  const front = 20 + swing;
  const robe = () => {
    pen.beginPath();
    pen.moveTo(-8, -76);
    pen.bezierCurveTo(-13, -58, -19, -42, back, HEM - 1 - wind);
    pen.quadraticCurveTo(-3, HEM + 7, front, HEM);
    pen.bezierCurveTo(16, -44, 12, -60, 10, -76);
    pen.closePath();
  };
  pen.fillStyle = tones.robe;
  robe();
  pen.fill();
  pen.save();
  pen.clip();
  pen.fillStyle = tones.shade;
  pen.beginPath();
  pen.moveTo(-9, -78);
  pen.bezierCurveTo(-6, -58, -10, -40, -9, -14);
  pen.lineTo(-40, -14);
  pen.lineTo(-40, -78);
  pen.fill();
  pen.strokeStyle = tones.trim;
  const band = (lift: number, width: number) => {
    pen.lineWidth = width;
    pen.beginPath();
    pen.moveTo(back - 4, HEM - 1 - wind - lift);
    pen.quadraticCurveTo(-3, HEM + 7 - lift, front + 4, HEM - lift);
    pen.stroke();
  };
  band(1.6, 3.2);
  band(10.5, 1.5);
  pen.fillStyle = tones.trim;
  pen.beginPath();
  for (let step = 0; step < 7; step += 1) {
    const t = (step + 0.5) / 7;
    const x = back + (front - back) * t;
    const y = HEM - 4 + 4 * t * (1 - t) * 4 - (1 - t) * wind;
    pen.moveTo(x - 2.4, y);
    pen.lineTo(x, y - 4.2);
    pen.lineTo(x + 2.4, y);
  }
  pen.fill();
  pen.restore();
  hood(pen, tones, wind * 0.6);
  pen.restore();
}

export function paintSitting(
  pen: Pen,
  at: Point,
  size: number,
  tones: TravelerTones,
  time: number,
): void {
  pen.save();
  pen.translate(at.x, at.y);
  pen.scale(-size / HEIGHT, size / HEIGHT);
  const breath = Math.sin(time * 1.5) * 0.5;
  pen.fillStyle = tones.robe;
  pen.beginPath();
  pen.moveTo(-8, -46 + breath);
  pen.bezierCurveTo(-18, -30, -25, -14, -27, 0);
  pen.lineTo(31, 0);
  pen.bezierCurveTo(33, -13, 20, -20, 10, -46 + breath);
  pen.fill();
  pen.save();
  pen.clip();
  pen.fillStyle = tones.shade;
  pen.beginPath();
  pen.moveTo(-8, -50);
  pen.quadraticCurveTo(-4, -20, -10, 0);
  pen.lineTo(-40, 0);
  pen.lineTo(-40, -50);
  pen.fill();
  pen.fillStyle = tones.trim;
  pen.fillRect(-40, -3.4, 90, 4);
  pen.restore();
  pen.translate(0, 31 + breath);
  hood(pen, tones, 0);
  pen.restore();
}

const GUIDE = { width: 0.82, headroom: 0.06, feetAt: 0.72 };

export const guideFrame = (size: number) => ({
  width: Math.round(size * GUIDE.width),
  height: Math.round(size * (1 + GUIDE.headroom)),
});

export function paintGuide(
  pen: Pen,
  size: number,
  tones: TravelerTones,
  time: number,
  part: GuidePart = 'all',
): void {
  const { width, height } = guideFrame(size);
  paintTraveler(pen, { x: width * GUIDE.feetAt, y: height }, size, tones, {
    walked: 0,
    pace: 0,
    facing: 1,
    time,
    ground: () => 0,
    part,
  });
}
