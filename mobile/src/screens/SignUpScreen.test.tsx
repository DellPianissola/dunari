import { fireEvent, screen } from '@testing-library/react-native';
import { ApiError } from '@dunari/core/api/client';
import {
  SignedUpWithoutSessionError,
  useAuth,
} from '@dunari/core/auth/AuthContext';
import { authValue } from '../../testing/auth';
import { renderScreen } from '../../testing/render';
import { SignUpScreen } from './SignUpScreen';

jest.mock('@dunari/core/auth/AuthContext', () => ({
  ...jest.requireActual('@dunari/core/auth/AuthContext'),
  useAuth: jest.fn(),
}));

const signUp = jest.fn();
const submitButton = () => screen.getByRole('button', { name: 'Criar conta' });

const fill = async (name: string, email: string, password: string) => {
  await fireEvent.changeText(screen.getByLabelText('Nome'), name);
  await fireEvent.changeText(screen.getByLabelText('E-mail'), email);
  await fireEvent.changeText(screen.getByLabelText('Senha'), password);
};

beforeEach(() => {
  signUp.mockReset();
  jest.mocked(useAuth).mockReturnValue(authValue({ signUp }));
});

describe('SignUpScreen', () => {
  it('enables the button only when the password meets every requirement', async () => {
    await renderScreen(<SignUpScreen onSignIn={jest.fn()} />);
    expect(submitButton()).toBeDisabled();

    await fill('Ana Souza', 'ana@dunari.app', 'segredo');
    expect(
      screen.getByLabelText('8 caracteres ou mais: pendente'),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('Uma letra: atendido')).toBeOnTheScreen();
    expect(screen.getByLabelText('Um número: pendente')).toBeOnTheScreen();
    expect(submitButton()).toBeDisabled();

    await fireEvent.changeText(screen.getByLabelText('Senha'), 'segredo12');
    expect(
      screen.getByLabelText('8 caracteres ou mais: atendido'),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('Um número: atendido')).toBeOnTheScreen();
    expect(submitButton()).toBeEnabled();
  });

  it('signs up with the name and the e-mail trimmed', async () => {
    signUp.mockResolvedValue(undefined);
    await renderScreen(<SignUpScreen onSignIn={jest.fn()} />);
    await fill(' Ana Souza ', ' ana@dunari.app ', 'segredo12');

    await fireEvent.press(submitButton());
    expect(signUp).toHaveBeenCalledWith({
      name: 'Ana Souza',
      email: 'ana@dunari.app',
      password: 'segredo12',
    });
  });

  it('sends to the sign-in with a notice when the account exists but the session did not open', async () => {
    signUp.mockRejectedValue(new SignedUpWithoutSessionError());
    const onSignIn = jest.fn();
    await renderScreen(<SignUpScreen onSignIn={onSignIn} />);
    await fill('Ana Souza', 'ana@dunari.app', 'segredo12');

    await fireEvent.press(submitButton());
    expect(onSignIn).toHaveBeenCalledWith(
      'Conta criada. Entre com seu e-mail e senha.',
    );
  });

  it('shows the error of the API and lets the user try again', async () => {
    signUp.mockRejectedValue(new ApiError(409, 'Este e-mail já tem conta.'));
    await renderScreen(<SignUpScreen onSignIn={jest.fn()} />);
    await fill('Ana Souza', 'ana@dunari.app', 'segredo12');

    await fireEvent.press(submitButton());
    expect(
      await screen.findByText('Este e-mail já tem conta.'),
    ).toBeOnTheScreen();
    expect(submitButton()).toBeEnabled();
  });

  it('goes back to the sign-in without a notice', async () => {
    const onSignIn = jest.fn();
    await renderScreen(<SignUpScreen onSignIn={onSignIn} />);

    await fireEvent.press(
      screen.getByRole('button', { name: 'Já tenho conta' }),
    );
    expect(onSignIn).toHaveBeenCalledWith(null);
  });

  it('moves from one field to the next with the keyboard', async () => {
    await renderScreen(<SignUpScreen onSignIn={jest.fn()} />);

    expect(screen.getByLabelText('Nome').props.returnKeyType).toBe('next');
    expect(screen.getByLabelText('E-mail').props.returnKeyType).toBe('next');
    expect(screen.getByLabelText('Senha').props.returnKeyType).toBe('go');
  });
});
