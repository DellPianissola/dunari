import { fireEvent, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';
import { useAuth } from '@dunari/core/auth/AuthContext';
import { authValue, USER } from '../../testing/auth';
import { animateInJs } from '../../testing/motion';
import { renderScreen } from '../../testing/render';
import { VEIL_ID } from '../components/Arrival';
import { SessionGate } from './SessionGate';

jest.mock('@dunari/core/auth/AuthContext', () => ({
  useAuth: jest.fn(),
}));
jest.mock('./AppScreen', () => {
  const { Text } = jest.requireActual('react-native');
  return { AppScreen: () => <Text>app</Text> };
});

const show = async (patch: Parameters<typeof authValue>[0]) => {
  jest.mocked(useAuth).mockReturnValue(authValue(patch));
  await renderScreen(<SessionGate />);
};

describe('SessionGate', () => {
  it('shows only the brand while the session is being restored', async () => {
    await show({ status: 'loading' });
    expect(screen.getByText('DUNARI')).toBeOnTheScreen();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('offers to try again when the server cannot be reached', async () => {
    const retry = jest.fn();
    await show({ status: 'unreachable', retry });
    expect(screen.getByText('Sem conexão')).toBeOnTheScreen();

    await fireEvent.press(
      screen.getByRole('button', { name: 'Tentar de novo' }),
    );
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it('shows the sign-in to who has no session', async () => {
    await show({ status: 'signedOut' });
    expect(screen.getByRole('header', { name: 'Entrar' })).toBeOnTheScreen();
  });

  it('shows the app to who is signed in', async () => {
    await show({ status: 'signedIn', user: USER });
    expect(screen.getByText('app')).toBeOnTheScreen();
  });

  it('lifts the splash off the screen that says there is no server', async () => {
    animateInJs();
    const reduceMotion = jest.mocked(AccessibilityInfo.isReduceMotionEnabled);
    reduceMotion.mockResolvedValue(false);
    await show({ status: 'unreachable' });
    expect(
      screen.getByTestId(VEIL_ID, { includeHiddenElements: true }),
    ).toBeOnTheScreen();
    reduceMotion.mockResolvedValue(true);
  });
});
