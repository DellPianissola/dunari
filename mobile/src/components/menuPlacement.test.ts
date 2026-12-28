import { menuPlacement } from './menuPlacement';

const ROOM = { x: 0, y: 0, width: 360, height: 760 };

describe('menuPlacement', () => {
  it('grows past a narrow field to the width it was asked, inside the room', () => {
    const field = { x: 250, y: 200, width: 86, height: 48 };
    expect(menuPlacement(field, ROOM, 320)).toMatchObject({
      left: 28,
      width: 320,
    });
    expect(menuPlacement(field, ROOM, 900).width).toBe(336);
  });

  it('opens under the field, as wide as it', () => {
    const field = { x: 24, y: 200, width: 312, height: 48 };
    expect(menuPlacement(field, ROOM)).toEqual({
      left: 24,
      width: 312,
      top: 252,
      maxHeight: 308,
    });
  });

  it('opens over a field near the bottom', () => {
    const field = { x: 24, y: 640, width: 312, height: 48 };
    expect(menuPlacement(field, ROOM)).toMatchObject({
      bottom: 124,
      maxHeight: 308,
    });
  });

  it('keeps a narrow field at the right inside the screen', () => {
    const field = { x: 240, y: 200, width: 96, height: 48 };
    const { left, width } = menuPlacement(field, ROOM);
    expect(width).toBe(220);
    expect(left + width).toBeLessThan(ROOM.width);
  });

  it('never asks for more height than there is', () => {
    const field = { x: 24, y: 150, width: 312, height: 48 };
    const short = { ...ROOM, height: 300 };
    expect(menuPlacement(field, short).maxHeight).toBeLessThanOrEqual(150);
  });
});
