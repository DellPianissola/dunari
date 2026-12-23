import { fireEvent, screen } from '@testing-library/react-native';
import { useAuth } from '@dunari/core/auth/AuthContext';
import { useSpace, useSpaces } from '@dunari/core/sync/SpaceContext';
import { authValue, USER } from '../../testing/auth';
import { renderScreen } from '../../testing/render';
import {
  SOLO_SPACE,
  SPACE,
  spacesValue,
  spaceValue,
} from '../../testing/space';
import { AccountSheet } from './AccountSheet';

jest.mock('@dunari/core/auth/AuthContext', () => ({
  useAuth: jest.fn(),
}));
jest.mock('@dunari/core/sync/SpaceContext', () => ({
  useSpace: jest.fn(),
  useSpaces: jest.fn(),
}));

const signOut = jest.fn();
const button = (name: string) => screen.getByRole('button', { name });

const open = async (pending: number) => {
  jest.mocked(useSpace).mockReturnValue(spaceValue({ pending }));
  await renderScreen(<AccountSheet visible onClose={jest.fn()} />);
};

beforeEach(() => {
  jest.clearAllMocks();
  signOut.mockResolvedValue(undefined);
  jest.mocked(useSpaces).mockReturnValue(spacesValue());
  jest
    .mocked(useAuth)
    .mockReturnValue(authValue({ status: 'signedIn', user: USER, signOut }));
});

describe('AccountSheet', () => {
  it('signs out at once when nothing is waiting to be sent', async () => {
    await open(0);
    expect(screen.getByText('Ana Souza')).toBeOnTheScreen();
    expect(screen.getByText('ana@dunari.app')).toBeOnTheScreen();

    await fireEvent.press(button('Sair'));
    expect(signOut).toHaveBeenCalledTimes(1);
  });

  it('leads to the categories', async () => {
    await open(0);

    await fireEvent.press(button('Categorias'));
    expect(screen.getByText('Categorias')).toBeOnTheScreen();
    expect(button('Adicionar categoria')).toBeOnTheScreen();
  });

  it('leads to the people of the space', async () => {
    await open(0);
    expect(screen.queryByRole('button', { name: 'Espaços' })).toBeNull();

    await fireEvent.press(button('Pessoas'));
    expect(button('Convidar alguém')).toBeOnTheScreen();
  });

  it('leads to the spaces when there is more than one', async () => {
    jest
      .mocked(useSpaces)
      .mockReturnValue(
        spacesValue({ spaces: [SPACE, { ...SOLO_SPACE, id: 'space-2' }] }),
      );
    await open(0);

    await fireEvent.press(button('Espaços'));
    expect(button('Abrir: Minhas Finanças')).toBeOnTheScreen();
  });

  it('opens the form to join with an invite', async () => {
    await open(0);

    await fireEvent.press(button('Entrar com um convite'));
    expect(screen.getByLabelText('Código')).toBeOnTheScreen();
  });

  it('stays busy and ignores more taps while signing out', async () => {
    signOut.mockReturnValue(new Promise(() => undefined));
    await open(0);

    await fireEvent.press(button('Sair'));
    expect(button('Sair')).toBeBusy();
    expect(button('Sair')).toBeDisabled();

    await fireEvent.press(button('Sair'));
    expect(signOut).toHaveBeenCalledTimes(1);
  });

  it('warns before discarding the changes that were not sent', async () => {
    await open(2);

    await fireEvent.press(button('Sair'));
    expect(signOut).not.toHaveBeenCalled();
    expect(screen.getByText('Sair sem enviar?')).toBeOnTheScreen();
    expect(
      screen.getByText(
        'Há 2 mudanças não enviadas. Sair agora descarta o que não foi enviado.',
      ),
    ).toBeOnTheScreen();

    await fireEvent.press(button('Cancelar'));
    expect(screen.getByText('Conta')).toBeOnTheScreen();
    expect(signOut).not.toHaveBeenCalled();

    await fireEvent.press(button('Sair'));
    await fireEvent.press(button('Sair mesmo assim'));
    expect(signOut).toHaveBeenCalledTimes(1);
  });

  it('has a single control to close', async () => {
    const onClose = jest.fn();
    jest.mocked(useSpace).mockReturnValue(spaceValue());
    await renderScreen(<AccountSheet visible onClose={onClose} />);

    await fireEvent.press(screen.getByLabelText('Fechar'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
