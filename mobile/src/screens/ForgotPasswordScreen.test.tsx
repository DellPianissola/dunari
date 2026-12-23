import { fireEvent, screen } from '@testing-library/react-native';
import { forgotPassword } from '@dunari/core/api/auth';
import { ApiError } from '@dunari/core/api/client';
import { ACCOUNT_TEXTS } from '@dunari/core/lib/account';
import { renderScreen } from '../../testing/render';
import { ForgotPasswordScreen } from './ForgotPasswordScreen';

jest.mock('@dunari/core/api/auth', () => ({ forgotPassword: jest.fn() }));

const submitButton = () =>
  screen.getByRole('button', { name: ACCOUNT_TEXTS.forgotSubmit });
const typeEmail = (email: string) =>
  fireEvent.changeText(screen.getByLabelText(ACCOUNT_TEXTS.email), email);

beforeEach(() => jest.clearAllMocks());

describe('ForgotPasswordScreen', () => {
  it('sends the trimmed e-mail and answers the same for any address', async () => {
    jest.mocked(forgotPassword).mockResolvedValue(undefined);
    await renderScreen(<ForgotPasswordScreen onSignIn={jest.fn()} />);
    expect(submitButton()).toBeDisabled();

    await typeEmail(' ana@dunari.app ');
    await fireEvent.press(submitButton());

    expect(forgotPassword).toHaveBeenCalledWith('ana@dunari.app');
    expect(await screen.findByText(ACCOUNT_TEXTS.forgotSent)).toBeOnTheScreen();
    expect(screen.queryByLabelText(ACCOUNT_TEXTS.email)).toBeNull();
  });

  it('shows the error of the API and lets it be tried again', async () => {
    jest
      .mocked(forgotPassword)
      .mockRejectedValue(new ApiError(429, 'Muitas tentativas.'));
    await renderScreen(<ForgotPasswordScreen onSignIn={jest.fn()} />);

    await typeEmail('ana@dunari.app');
    await fireEvent.press(submitButton());

    expect(await screen.findByText('Muitas tentativas.')).toBeOnTheScreen();
    expect(submitButton()).toBeEnabled();
  });

  it('goes back to the sign-in', async () => {
    const onSignIn = jest.fn();
    await renderScreen(<ForgotPasswordScreen onSignIn={onSignIn} />);

    await fireEvent.press(
      screen.getByRole('button', { name: ACCOUNT_TEXTS.backToSignIn }),
    );

    expect(onSignIn).toHaveBeenCalledTimes(1);
  });
});
