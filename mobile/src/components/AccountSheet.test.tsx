import { Linking } from 'react-native';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { ApiError } from '@dunari/core/api/client';
import type { SubscriptionView } from '@dunari/core/api/subscription';
import { useSubscription } from '@dunari/core/api/useSubscription';
import { useAuth } from '@dunari/core/auth/AuthContext';
import { useSpace, useSpaces } from '@dunari/core/sync/SpaceContext';
import { version } from '../../package.json';
import { authValue, USER } from '../../testing/auth';
import { inScreen, renderScreen } from '../../testing/render';
import {
  SOLO_SPACE,
  SPACE,
  spacesValue,
  spaceValue,
} from '../../testing/space';
import { AccountSheet } from './AccountSheet';

jest.mock('@dunari/core/api/useSubscription', () => ({
  useSubscription: jest.fn(),
}));
jest.mock('@dunari/core/auth/AuthContext', () => ({
  useAuth: jest.fn(),
}));
jest.mock('@dunari/core/sync/SpaceContext', () => ({
  useSpace: jest.fn(),
  useSpaces: jest.fn(),
}));

const signOut = jest.fn();
const deleteAccount = jest.fn();
const button = (name: string) => screen.getByRole('button', { name });

function subscribed(subscription: SubscriptionView | null) {
  jest.mocked(useSubscription).mockReturnValue({
    subscription,
    busy: false,
    error: null,
    waiting: false,
    reload: jest.fn(),
    subscribe: jest.fn(),
    cancel: jest.fn(),
  });
}

const open = async (pending: number) => {
  jest.mocked(useSpace).mockReturnValue(spaceValue({ pending }));
  await renderScreen(<AccountSheet visible onClose={jest.fn()} />);
};

beforeEach(() => {
  jest.clearAllMocks();
  signOut.mockResolvedValue(undefined);
  jest.mocked(useSpaces).mockReturnValue(spacesValue());
  subscribed(null);
  jest
    .mocked(useAuth)
    .mockReturnValue(
      authValue({ status: 'signedIn', user: USER, signOut, deleteAccount }),
    );
});

describe('AccountSheet', () => {
  it('signs out at once when nothing is waiting to be sent', async () => {
    await open(0);
    expect(screen.getByText('Ana Souza')).toBeOnTheScreen();
    expect(screen.getByText('ana@dunari.app')).toBeOnTheScreen();

    await fireEvent.press(button('Sair'));
    expect(signOut).toHaveBeenCalledTimes(1);
  });

  it('shows the version of the app', async () => {
    await open(0);
    expect(screen.getByText(`versão ${version}`)).toBeOnTheScreen();
  });

  it('tells how many people and categories the space has', async () => {
    await open(0);
    expect(button('Pessoas')).toHaveAccessibilityValue({ text: '2' });
    expect(button('Categorias')).toHaveAccessibilityValue({ text: '2' });
    expect(screen.getByText('Nossas Finanças')).toBeOnTheScreen();
  });

  it('leads to the categories', async () => {
    await open(0);

    await fireEvent.press(button('Categorias'));
    expect(screen.getByText('Categorias')).toBeOnTheScreen();
    expect(button('Adicionar categoria')).toBeOnTheScreen();
  });

  it('leads to the payment methods', async () => {
    await open(0);
    expect(button('Contas e cartões')).toHaveAccessibilityValue({
      text: '0',
    });

    await fireEvent.press(button('Contas e cartões'));
    expect(button('Adicionar')).toBeOnTheScreen();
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
    expect(screen.queryByRole('button', { name: 'Pessoas' })).toBeNull();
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

  it('goes back to the menu when the changes are sent meanwhile', async () => {
    await open(2);
    await fireEvent.press(button('Sair'));

    jest.mocked(useSpace).mockReturnValue(spaceValue({ pending: 0 }));
    await screen.rerender(
      inScreen(<AccountSheet visible onClose={jest.fn()} />),
    );
    expect(screen.getByText('Conta')).toBeOnTheScreen();
    expect(screen.queryByText('Sair sem enviar?')).toBeNull();
  });

  it('deletes the account only with the password', async () => {
    deleteAccount.mockRejectedValue(new ApiError(403, 'Senha incorreta.'));
    await open(0);

    await fireEvent.press(button('Excluir conta'));
    expect(
      screen.getByText('Não dá para desfazer nem recuperar depois.'),
    ).toBeOnTheScreen();
    expect(button('Excluir conta')).toBeDisabled();
    expect(deleteAccount).not.toHaveBeenCalled();

    await fireEvent.changeText(
      screen.getByLabelText('Digite sua senha para confirmar'),
      'errada',
    );
    await fireEvent.press(button('Excluir conta'));
    expect(deleteAccount).toHaveBeenCalledWith('errada');
    expect(await screen.findByText('Senha incorreta.')).toBeOnTheScreen();
  });

  it('opens the privacy policy on the web', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await open(0);

    await fireEvent.press(button('Política de privacidade'));
    expect(openURL).toHaveBeenCalledWith('https://dunari.test/privacidade');
  });

  it('steps back one screen at a time, by the arrow or the system', async () => {
    await open(0);
    expect(screen.queryByRole('button', { name: 'Voltar' })).toBeNull();
    await fireEvent.press(button('Categorias'));
    await fireEvent.press(button('Adicionar categoria'));
    expect(screen.getByText('Nova categoria')).toBeOnTheScreen();

    await fireEvent.press(button('Voltar'));
    expect(button('Adicionar categoria')).toBeOnTheScreen();

    await act(async () => {
      screen.container
        .queryAll(
          (node) => node.props.visible && 'onRequestClose' in node.props,
        )[0]
        .props.onRequestClose();
    });
    expect(screen.getByText('Conta')).toBeOnTheScreen();
  });

  it('starts from the menu each time it opens', async () => {
    await open(0);
    await fireEvent.press(button('Categorias'));
    await screen.rerender(
      inScreen(<AccountSheet visible={false} onClose={jest.fn()} />),
    );
    await screen.rerender(
      inScreen(<AccountSheet visible onClose={jest.fn()} />),
    );
    expect(screen.getByText('Conta')).toBeOnTheScreen();
  });

  it('has a single control to close', async () => {
    const onClose = jest.fn();
    jest.mocked(useSpace).mockReturnValue(spaceValue());
    await renderScreen(<AccountSheet visible onClose={onClose} />);

    await fireEvent.press(screen.getByLabelText('Fechar'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('shows no subscription to a free account, and never a price', async () => {
    subscribed({ plan: 'FREE', endsAt: null, renews: false, courtesy: false });
    await open(0);

    expect(screen.queryByText('Assinatura')).toBeNull();
    expect(screen.queryByText(/R\$/)).toBeNull();
  });

  it('tells the plan of who subscribed, and how it renews', async () => {
    subscribed({ plan: 'YEARLY', endsAt: null, renews: true, courtesy: false });
    await open(0);

    fireEvent.press(button('Assinatura'));

    expect(await screen.findByText('Renova todo ano no cartão')).toBeVisible();
    expect(screen.queryByText(/R\$/)).toBeNull();
  });
});
