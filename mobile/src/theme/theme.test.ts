import { THEMES } from '../../../brand/theme';
import { themeFor } from './theme';

describe('themeFor', () => {
  it('follows the dark scheme of the system', () => {
    expect(themeFor('dark')).toEqual({ name: 'dark', colors: THEMES.dark });
  });

  it('falls back to light when the system says nothing', () => {
    expect(themeFor(null).name).toBe('light');
    expect(themeFor(undefined).name).toBe('light');
  });
});
