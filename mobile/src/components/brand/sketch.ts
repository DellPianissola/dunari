import type { Pen } from '../../../../brand/traveler';

export interface Shape {
  d: string;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  clip?: number;
}

export interface Sketch {
  shapes: Shape[];
  clips: string[];
}

interface State {
  matrix: [number, number, number, number, number, number];
  fillStyle: string | object;
  strokeStyle: string | object;
  lineWidth: number;
  clip?: number;
}

const ARC = 0.5522847498;
const QUARTERS: [number, number][][] = [
  [
    [1, ARC],
    [ARC, 1],
    [0, 1],
  ],
  [
    [-ARC, 1],
    [-1, ARC],
    [-1, 0],
  ],
  [
    [-1, -ARC],
    [-ARC, -1],
    [0, -1],
  ],
  [
    [ARC, -1],
    [1, -ARC],
    [1, 0],
  ],
];

const round = (value: number) => Math.round(value * 100) / 100;

export function sketchPen(): Pen & { sketch: Sketch } {
  const sketch: Sketch = { shapes: [], clips: [] };
  const saved: State[] = [];
  let state: State = {
    matrix: [1, 0, 0, 1, 0, 0],
    fillStyle: '#000000',
    strokeStyle: '#000000',
    lineWidth: 1,
  };
  let path = '';

  const at = (x: number, y: number) => {
    const [a, b, c, d, e, f] = state.matrix;
    return `${round(a * x + c * y + e)} ${round(b * x + d * y + f)}`;
  };
  const add = (command: string, ...points: [number, number][]) => {
    path += `${command}${points.map(([x, y]) => at(x, y)).join(' ')}`;
  };

  return {
    sketch,
    get fillStyle() {
      return state.fillStyle;
    },
    set fillStyle(value) {
      state.fillStyle = value;
    },
    get strokeStyle() {
      return state.strokeStyle;
    },
    set strokeStyle(value) {
      state.strokeStyle = value;
    },
    get lineWidth() {
      return state.lineWidth;
    },
    set lineWidth(value) {
      state.lineWidth = value;
    },
    save: () => {
      saved.push({ ...state, matrix: [...state.matrix] });
    },
    restore: () => {
      state = saved.pop() ?? state;
    },
    translate: (x, y) => {
      const [a, b, c, d] = state.matrix;
      state.matrix[4] += a * x + c * y;
      state.matrix[5] += b * x + d * y;
    },
    scale: (x, y) => {
      const [a, b, c, d, e, f] = state.matrix;
      state.matrix = [a * x, b * x, c * y, d * y, e, f];
    },
    beginPath: () => {
      path = '';
    },
    closePath: () => {
      path += 'Z';
    },
    moveTo: (x, y) => add('M', [x, y]),
    lineTo: (x, y) => add(path ? 'L' : 'M', [x, y]),
    quadraticCurveTo: (cx, cy, x, y) => add('Q', [cx, cy], [x, y]),
    bezierCurveTo: (ax, ay, bx, by, x, y) =>
      add('C', [ax, ay], [bx, by], [x, y]),
    ellipse: (x, y, radiusX, radiusY, rotation) => {
      const cos = Math.cos(rotation);
      const sin = Math.sin(rotation);
      const on = ([u, v]: [number, number]): [number, number] => [
        x + u * radiusX * cos - v * radiusY * sin,
        y + u * radiusX * sin + v * radiusY * cos,
      ];
      add('M', on([1, 0]));
      for (const quarter of QUARTERS) add('C', ...quarter.map(on));
      path += 'Z';
    },
    fill: () => {
      sketch.shapes.push({
        d: path,
        fill: String(state.fillStyle),
        clip: state.clip,
      });
    },
    stroke: () => {
      const [a, b, c, d] = state.matrix;
      sketch.shapes.push({
        d: path,
        stroke: String(state.strokeStyle),
        strokeWidth: round(
          state.lineWidth * Math.sqrt(Math.abs(a * d - b * c)),
        ),
        clip: state.clip,
      });
    },
    clip: () => {
      state.clip = sketch.clips.push(path) - 1;
    },
    fillRect: (x, y, width, height) => {
      const before = path;
      path = '';
      add('M', [x, y]);
      add('L', [x + width, y], [x + width, y + height], [x, y + height]);
      sketch.shapes.push({
        d: `${path}Z`,
        fill: String(state.fillStyle),
        clip: state.clip,
      });
      path = before;
    },
  };
}
