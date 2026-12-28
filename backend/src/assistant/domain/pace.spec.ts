import { Pace } from './pace';

describe('Pace', () => {
  it('lets a key through until the window is full, then again when it empties', () => {
    const pace = new Pace(2, 1000);
    expect(pace.allows('paul', 0)).toBe(true);
    expect(pace.allows('paul', 100)).toBe(true);
    expect(pace.allows('paul', 200)).toBe(false);
    expect(pace.allows('chani', 200)).toBe(true);
    expect(pace.allows('paul', 1000)).toBe(true);
  });

  it('does not count the calls it refused', () => {
    const pace = new Pace(1, 1000);
    expect(pace.allows('paul', 0)).toBe(true);
    expect(pace.allows('paul', 999)).toBe(false);
    expect(pace.allows('paul', 1000)).toBe(true);
  });
});
