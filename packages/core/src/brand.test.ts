import { contrastRatio, mixed } from '../../../brand/contrast';
import {
  FONT_SIZE,
  ICON_SIZE,
  OPACITY,
  RADIUS,
  scaleVariables,
  SPACING,
  TOUCH_MIN,
} from '../../../brand/theme';

describe('brand scales', () => {
  it('become CSS variables the web can read', () => {
    const variables = scaleVariables();
    expect(variables['--dunari-space-1']).toBe(`${SPACING[0]}px`);
    expect(variables[`--dunari-space-${SPACING.length}`]).toBe(
      `${SPACING.at(-1)}px`,
    );
    expect(variables['--dunari-radius-mobile-card']).toBe(
      `${RADIUS.mobileCard}px`,
    );
    expect(variables['--dunari-font-size-body']).toBe(
      `${FONT_SIZE.body / 16}rem`,
    );
    expect(variables['--dunari-icon-size-md']).toBe(`${ICON_SIZE.md}px`);
    expect(variables['--dunari-opacity-pressed-row']).toBe(
      String(OPACITY.pressedRow),
    );
    expect(variables['--dunari-touch-min']).toBe(`${TOUCH_MIN}px`);
  });

  it('mix a color over a backdrop', () => {
    expect(mixed('#000000', '#ffffff', 0)).toBe('#ffffff');
    expect(mixed('#000000', '#ffffff', 1)).toBe('#000000');
    expect(mixed('#ff0000', '#0000ff', 0.5)).toBe('#800080');
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21);
  });
});
