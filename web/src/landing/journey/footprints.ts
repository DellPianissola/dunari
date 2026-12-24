import { type Heading, headingOf } from './math';

const FOOTPRINTS = 14;

export interface Trail {
  cell: number;
  prints: number[];
}

export const freshTrail = (cell: number, facing: Heading): Trail => ({
  cell,
  prints: Array.from(
    { length: FOOTPRINTS },
    (_, index) => cell - facing * (FOOTPRINTS - index),
  ),
});

export function tread(trail: Trail, cell: number): Trail {
  if (cell === trail.cell) return trail;
  const way = headingOf(cell - trail.cell);
  const steps = Math.min(Math.abs(cell - trail.cell), FOOTPRINTS);
  const left = Array.from(
    { length: steps },
    (_, index) => cell - way * (steps - index),
  );
  const older = trail.prints.filter(
    (print) => print !== cell && !left.includes(print),
  );
  return { cell, prints: [...older, ...left].slice(-FOOTPRINTS) };
}

export const wear = (age: number) => 1 - age / FOOTPRINTS;
