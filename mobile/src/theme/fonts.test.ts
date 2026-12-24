import { renderHook } from '@testing-library/react-native';
import { useFonts } from 'expo-font';
import { useFontsSettled } from './fonts';

jest.mock('expo-font', () => ({
  ...jest.requireActual('expo-font'),
  useFonts: jest.fn(),
}));

const settled = async (state: [boolean, Error | null]) => {
  jest.mocked(useFonts).mockReturnValue(state);
  const { result } = await renderHook(() => useFontsSettled());
  return result.current;
};

describe('useFontsSettled', () => {
  it('waits while the fonts load', async () => {
    expect(await settled([false, null])).toBe(false);
  });

  it('goes on when the fonts are ready', async () => {
    expect(await settled([true, null])).toBe(true);
  });

  it('goes on with the system font when a font fails', async () => {
    expect(await settled([false, new Error('font')])).toBe(true);
  });

  it('loads the icon font together with the text fonts', async () => {
    await settled([true, null]);
    expect(Object.keys(jest.mocked(useFonts).mock.calls[0][0])).toEqual([
      'DMSans_400Regular',
      'DMSans_500Medium',
      'DMSans_600SemiBold',
      'DMSans_700Bold',
      'Marcellus_400Regular',
      'material-community',
    ]);
  });
});
