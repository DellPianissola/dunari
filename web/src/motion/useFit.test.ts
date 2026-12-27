import { describe, expect, it } from 'vitest';
import { rowsThatFit } from './useFit';

describe('rowsThatFit', () => {
  it('fills the height with whole rows', () => {
    expect(rowsThatFit(620, 62, 5)).toBe(10);
    expect(rowsThatFit(619, 62, 5)).toBe(9);
  });

  it('never goes below the least', () => {
    expect(rowsThatFit(100, 62, 5)).toBe(5);
    expect(rowsThatFit(0, 62, 5)).toBe(5);
  });

  it('keeps the least while there is no row to measure', () => {
    expect(rowsThatFit(620, 0, 5)).toBe(5);
  });
});
