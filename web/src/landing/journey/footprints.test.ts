import { describe, expect, it } from 'vitest';
import { freshTrail, tread } from './footprints';

const walk = (cells: number[]) => cells.reduce(tread, freshTrail(cells[0], 1));

describe('footprints', () => {
  it('starts with the way already walked', () => {
    const { prints } = freshTrail(20, 1);
    expect(prints.at(0)).toBe(6);
    expect(prints.at(-1)).toBe(19);
  });

  it('starts on the other side for who faces back', () => {
    const { prints } = freshTrail(20, -1);
    expect(prints.at(0)).toBe(34);
    expect(prints.at(-1)).toBe(21);
  });

  it('leaves the prints behind who turns back', () => {
    const { prints } = walk([20, 19, 18, 17]);
    expect(prints.slice(-3)).toEqual([20, 19, 18]);
    expect(prints).not.toContain(17);
  });

  it('has every print on the other side after a long way back', () => {
    const { cell, prints } = walk([40, 30, 20]);
    expect(prints).toHaveLength(14);
    expect(Math.min(...prints)).toBeGreaterThan(cell);
  });

  it('never repeats a print', () => {
    const { prints } = walk([20, 15, 22, 18, 21]);
    expect(new Set(prints).size).toBe(prints.length);
  });
});
