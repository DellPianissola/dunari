import { fireEvent, screen } from '@testing-library/react-native';
import { ApiError } from '@dunari/core/api/client';
import { useAuth } from '@dunari/core/auth/AuthContext';
import { ACCOUNT_TEXTS } from '@dunari/core/lib/account';
import { version } from '../../package.json';
import { authValue } from '../../testing/auth';
import { renderScreen } from '../../testing/render';
import { SignInScreen } from './SignInScreen';

jest.mock('@dunari/core/auth/AuthContext', () => ({
  useAuth: jest.fn(),
}));

const signIn = jest.fn();
const LINKS = { onSignUp: jest.fn(), onForgot: jest.fn() };

const submitButton = () =>
  screen.getByRole('button', { name: ACCOUNT_TEXTS.signIn });

beforeEach(() => {
  signIn.mockReset();
  jest.mocked(useAuth).mockReturnValue(authValue({ signIn }));
});

describe('SignInScreen', () => {
  it('enables the button only with a valid e-mail and a password', async () => {
    await renderScreen(<SignInScreen notice={null} {...LINKS} />);
    expect(submitButton()).toBeDisabled();

    await fireEvent.changeText(
      screen.getByLabelText(ACCOUNT_TEXTS.email),
      'ana@',
    );
    await fireEvent.changeText(
      screen.getByLabelText(ACCOUNT_TEXTS.password),
      'segredo1',
    );
    expect(submitButton()).toBeDisabled();

    await fireEvent.changeText(
      screen.getByLabelText(ACCOUNT_TEXTS.email),
      'ana@dunari.app',
    );
    expect(submitButton()).toBeEnabled();

    await fireEvent.changeText(
      screen.getByLabelText(ACCOUNT_TEXTS.password),
      '',
    );
    expect(submitButton()).toBeDisabled();
  });

  it('signs in with the trimmed e-mail and shows the error of the API', async () => {
    signIn.mockRejectedValue(new ApiError(401, 'E-mail ou senha incorretos.'));
    await renderScreen(<SignInScreen notice={null} {...LINKS} />);

    await fireEvent.changeText(
      screen.getByLabelText(ACCOUNT_TEXTS.email),
      ' ana@dunari.app ',
    );
    await fireEvent.changeText(
      screen.getByLabelText(ACCOUNT_TEXTS.password),
      'segredo1',
    );
    await fireEvent.press(submitButton());

    expect(signIn).toHaveBeenCalledWith('ana@dunari.app', 'segredo1');
    expect(
      await screen.findByText('E-mail ou senha incorretos.'),
    ).toBeOnTheScreen();
    expect(submitButton()).toBeEnabled();
  });

  it('shows the notice that comes from the sign-up', async () => {
    await renderScreen(
      <SignInScreen notice={ACCOUNT_TEXTS.createdButSignedOut} {...LINKS} />,
    );
    expect(
      screen.getByText(ACCOUNT_TEXTS.createdButSignedOut),
    ).toBeOnTheScreen();
  });

  it('moves from the e-mail to the password with the keyboard', async () => {
    await renderScreen(<SignInScreen notice={null} {...LINKS} />);

    expect(screen.getByLabelText('E-mail').props.returnKeyType).toBe('next');
    expect(screen.getByLabelText('Senha').props.returnKeyType).toBe('go');
  });

  it('reveals the password on request', async () => {
    await renderScreen(<SignInScreen notice={null} {...LINKS} />);
    const password = screen.getByLabelText(ACCOUNT_TEXTS.password);
    expect(password.props.secureTextEntry).toBe(true);

    await fireEvent.press(screen.getByLabelText(ACCOUNT_TEXTS.showPassword));
    expect(
      screen.getByLabelText(ACCOUNT_TEXTS.password).props.secureTextEntry,
    ).toBe(false);
  });

  it('offers the password recovery', async () => {
    await renderScreen(<SignInScreen notice={null} {...LINKS} />);

    await fireEvent.press(
      screen.getByRole('button', { name: ACCOUNT_TEXTS.toForgot }),
    );

    expect(LINKS.onForgot).toHaveBeenCalledTimes(1);
  });

  it('shows the version of the app', async () => {
    await renderScreen(<SignInScreen notice={null} {...LINKS} />);
    expect(screen.getByText(`versão ${version}`)).toBeOnTheScreen();
  });
});
