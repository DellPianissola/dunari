import { fireEvent, screen } from '@testing-library/react-native';
import type { ComponentProps } from 'react';
import { useAuth } from '@dunari/core/auth/AuthContext';
import { SpaceProvider } from '@dunari/core/sync/SpaceContext';
import { authValue, USER } from '../../testing/auth';
import { renderScreen } from '../../testing/render';
import { AppScreen } from './AppScreen';

jest.mock('@dunari/core/auth/AuthContext', () => ({
  useAuth: jest.fn(),
}));
jest.mock('@dunari/core/sync/SpaceContext', () => ({
  SpaceProvider: jest.fn(),
}));
jest.mock('./WorkspaceScreen', () => {
  const { Text } = jest.requireActual('react-native');
  return { WorkspaceScreen: () => <Text>workspace</Text> };
});

type Slots = ComponentProps<typeof SpaceProvider>;

const signOut = jest.fn();
const retry = jest.fn();
const button = (name: string) => screen.getByRole('button', { name });

const show = async (slot: (slots: Slots) => Slots['children']) => {
  jest.mocked(SpaceProvider).mockImplementation((slots) => <>{slot(slots)}</>);
  await renderScreen(<AppScreen />);
};

beforeEach(() => {
  jest.clearAllMocks();
  jest
    .mocked(useAuth)
    .mockReturnValue(authValue({ status: 'signedIn', user: USER, signOut }));
});

describe('AppScreen', () => {
  it('shows only the brand while the space loads', async () => {
    await show((slots) => slots.loading);
    expect(screen.getByText('DUNARI')).toBeOnTheScreen();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('shows the workspace when the space is ready', async () => {
    await show((slots) => slots.children);
    expect(screen.getByText('workspace')).toBeOnTheScreen();
  });

  it('offers to retry or sign out when the load fails', async () => {
    await show((slots) => slots.failed(retry, 'failed'));
    expect(
      screen.getByText('Não foi possível carregar seus dados.'),
    ).toBeOnTheScreen();

    await fireEvent.press(button('Tentar de novo'));
    expect(retry).toHaveBeenCalledTimes(1);

    await fireEvent.press(button('Sair'));
    expect(signOut).toHaveBeenCalledTimes(1);
  });

  it('says it is the connection when the load fails offline', async () => {
    await show((slots) => slots.failed(retry, 'offline'));
    expect(
      screen.getByText('Sem conexão. Não foi possível carregar seus dados.'),
    ).toBeOnTheScreen();
  });
});
