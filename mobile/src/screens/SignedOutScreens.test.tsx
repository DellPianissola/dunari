import { act, fireEvent, screen } from '@testing-library/react-native';
import { AccessibilityInfo, BackHandler } from 'react-native';
import {
  SignedUpWithoutSessionError,
  useAuth,
} from '@dunari/core/auth/AuthContext';
import { authValue } from '../../testing/auth';
import { animateInJs } from '../../testing/motion';
import { renderScreen } from '../../testing/render';
import { LEAVING_PAGE_ID } from '../components/Turn';
import { SignedOutScreens } from './SignedOutScreens';

jest.mock('@dunari/core/auth/AuthContext', () => ({
  ...jest.requireActual('@dunari/core/auth/AuthContext'),
  useAuth: jest.fn(),
}));

const signUp = jest.fn();
const remove = jest.fn();
const listen = jest.spyOn(BackHandler, 'addEventListener');

const header = (name: string) => screen.queryByRole('header', { name });
const openSignUp = () =>
  fireEvent.press(screen.getByRole('button', { name: 'Criar uma conta' }));

beforeEach(() => {
  jest.clearAllMocks();
  listen.mockReturnValue({ remove });
  jest.mocked(useAuth).mockReturnValue(authValue({ signUp }));
});

describe('SignedOutScreens', () => {
  it('leaves the back button to the system on the sign-in', async () => {
    await renderScreen(<SignedOutScreens />);

    expect(header('Entrar')).toBeOnTheScreen();
    expect(listen).not.toHaveBeenCalled();
  });

  it('goes back from the sign-up to the sign-in with the back button', async () => {
    await renderScreen(<SignedOutScreens />);
    await openSignUp();
    expect(header('Criar conta')).toBeOnTheScreen();

    const [event, onBack] = listen.mock.calls[0];
    expect(event).toBe('hardwareBackPress');
    let handled: boolean | null | undefined;
    await act(async () => {
      handled = onBack({ type: 'hardwareBackPress', timeStamp: 0 });
    });

    expect(handled).toBe(true);
    expect(header('Entrar')).toBeOnTheScreen();
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it('slides from the sign-in to the sign-up', async () => {
    const reduceMotion = jest.mocked(AccessibilityInfo.isReduceMotionEnabled);
    animateInJs();
    reduceMotion.mockResolvedValue(false);
    await renderScreen(<SignedOutScreens />);
    await openSignUp();
    expect(
      screen.getByTestId(LEAVING_PAGE_ID, { includeHiddenElements: true }),
    ).toHaveTextContent(/Esqueci minha senha/);
    reduceMotion.mockResolvedValue(true);
  });

  it('opens the password recovery and comes back with the back button', async () => {
    await renderScreen(<SignedOutScreens />);
    await fireEvent.press(
      screen.getByRole('button', { name: 'Esqueci minha senha' }),
    );
    expect(header('Recuperar senha')).toBeOnTheScreen();

    const [, onBack] = listen.mock.calls[0];
    await act(async () => {
      onBack({ type: 'hardwareBackPress', timeStamp: 0 });
    });
    expect(header('Entrar')).toBeOnTheScreen();

    await fireEvent.press(
      screen.getByRole('button', { name: 'Esqueci minha senha' }),
    );
    await fireEvent.press(
      screen.getByRole('button', { name: 'Voltar para entrar' }),
    );
    expect(header('Entrar')).toBeOnTheScreen();
  });

  it('brings the notice of the sign-up to the sign-in and drops it on the way back', async () => {
    signUp.mockRejectedValue(new SignedUpWithoutSessionError());
    await renderScreen(<SignedOutScreens />);
    await openSignUp();
    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Ana Souza');
    await fireEvent.changeText(
      screen.getByLabelText('E-mail'),
      'ana@dunari.app',
    );
    await fireEvent.changeText(screen.getByLabelText('Senha'), 'segredo12');
    await fireEvent.press(screen.getByRole('button', { name: 'Criar conta' }));

    expect(
      await screen.findByText('Conta criada. Entre com seu e-mail e senha.'),
    ).toBeOnTheScreen();

    await openSignUp();
    await fireEvent.press(
      screen.getByRole('button', { name: 'Já tenho conta' }),
    );
    expect(
      screen.queryByText('Conta criada. Entre com seu e-mail e senha.'),
    ).toBeNull();
  });
});
