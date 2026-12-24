import { describe, expect, it } from 'vitest';
import { bezierEase, countAt } from '../../../brand/motion';

describe('bezierEase', () => {
  const linear = bezierEase([0, 0, 1, 1]);
  const easeOut = bezierEase([0.23, 1, 0.32, 1]);

  it('starts at nothing and ends whole', () => {
    expect(easeOut(0)).toBe(0);
    expect(easeOut(1)).toBe(1);
    expect(easeOut(-1)).toBe(0);
    expect(easeOut(2)).toBe(1);
  });

  it('follows the curve it was given', () => {
    expect(linear(0.25)).toBeCloseTo(0.25, 3);
    expect(easeOut(0.25)).toBeGreaterThan(0.6);
    expect(easeOut(0.5)).toBeGreaterThan(easeOut(0.25));
  });
});

describe('countAt', () => {
  it('goes from one amount to the other in whole cents', () => {
    expect(countAt(0, 123456, 0)).toBe(0);
    expect(countAt(0, 123456, 1)).toBe(123456);
    const middle = countAt(0, 123456, 0.3);
    expect(Number.isInteger(middle)).toBe(true);
    expect(middle).toBeGreaterThan(0);
    expect(middle).toBeLessThan(123456);
  });

  it('counts down and below zero', () => {
    expect(countAt(50000, -20000, 1)).toBe(-20000);
    expect(countAt(50000, -20000, 0.3)).toBeLessThan(50000);
  });

  it('lands on the amount once the time is over', () => {
    expect(countAt(0, 999, 1.4)).toBe(999);
  });
});
