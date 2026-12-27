import { TOUR_STEPS, tourPlacement, tourProgress, tourStepsFor } from './tour';

const VIEWPORT = { width: 1000, height: 800 };
const CARD = { width: 300, height: 160 };
const ROOM = { gap: 12, margin: 16 };

const place = (target: {
  top: number;
  left: number;
  width: number;
  height: number;
}) => tourPlacement(target, CARD, VIEWPORT, ROOM);

describe('tourStepsFor', () => {
  it('keeps the order and drops steps with nothing to point at', () => {
    const present = new Set(['account', 'period', 'screens']);
    expect(
      tourStepsFor((key) => present.has(key)).map(({ key }) => key),
    ).toEqual(['screens', 'period', 'account']);
  });

  it('gives every step a title and a body', () => {
    for (const step of TOUR_STEPS) {
      expect(step.title).not.toBe('');
      expect(step.body).not.toBe('');
    }
  });
});

describe('tourProgress', () => {
  it('counts from one', () => {
    expect(tourProgress(0, 7)).toBe('1 de 7');
    expect(tourProgress(6, 7)).toBe('7 de 7');
  });
});

describe('tourPlacement', () => {
  it('sits below a target near the top, centred on it', () => {
    expect(place({ top: 20, left: 400, width: 200, height: 40 })).toEqual({
      top: 72,
      left: 350,
    });
  });

  it('goes above when there is no room below', () => {
    expect(place({ top: 700, left: 400, width: 200, height: 60 })).toEqual({
      top: 528,
      left: 350,
    });
  });

  it('goes beside a target as tall as the screen', () => {
    expect(place({ top: 0, left: 0, width: 220, height: 800 })).toEqual({
      top: 320,
      left: 232,
    });
    expect(place({ top: 0, left: 780, width: 220, height: 800 })).toEqual({
      top: 320,
      left: 468,
    });
  });

  it('never leaves the screen', () => {
    expect(place({ top: 20, left: 0, width: 40, height: 40 })).toEqual({
      top: 72,
      left: 16,
    });
    expect(place({ top: 20, left: 960, width: 40, height: 40 })).toEqual({
      top: 72,
      left: 684,
    });
  });

  it('stays on screen over a target that fills it', () => {
    expect(place({ top: 0, left: 0, width: 1000, height: 800 })).toEqual({
      top: 624,
      left: 350,
    });
  });
});
