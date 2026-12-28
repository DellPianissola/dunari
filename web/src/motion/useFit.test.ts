import { describe, expect, it } from 'vitest';
import { rowsThatFit } from './useFit';

describe('rowsThatFit', () => {
  it('fills the height with whole rows', () => {
    expect(rowsThatFit(620, 62, 5)).toBe(10);
    expect(rowsThatFit(619, 62, 5)).toBe(9);
  });

  it('shows what a short height holds, down to one row', () => {
    expect(rowsThatFit(130, 62, 5)).toBe(2);
    expect(rowsThatFit(40, 62, 5)).toBe(1);
  });

  it('keeps the given count while there is no height to measure', () => {
    expect(rowsThatFit(0, 62, 5)).toBe(5);
  });

  it('keeps the given count while there is no row to measure', () => {
    expect(rowsThatFit(620, 0, 5)).toBe(5);
  });
});
