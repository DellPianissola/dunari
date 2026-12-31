import { act, render, screen } from '@testing-library/react-native';
import { loadHiddenValues } from '@dunari/core/sync/hiddenValues';
import RootLayout from '../app/_layout';

jest.mock('./runtime', () => ({}));
jest.mock('./theme/fonts', () => ({ useFontsSettled: () => true }));
jest.mock('expo-router', () => {
  const { Text: Line } =
    jest.requireActual<typeof import('react-native')>('react-native');
  return { Stack: () => <Line>screens</Line> };
});
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock('@dunari/core/auth/AuthContext', () => ({
  AuthProvider: ({ children }: { children: React.ReactNode }) => children,
}));

describe('RootLayout', () => {
  it('paints nothing until the choice of hiding values has been read', async () => {
    await render(<RootLayout />);
    expect(screen.queryByText('screens')).toBeNull();

    await act(loadHiddenValues);

    expect(screen.getByText('screens')).toBeTruthy();
  });
});
