import { fireEvent, screen } from '@testing-library/react-native';
import { resendConfirmation } from '@dunari/core/api/auth';
import { ApiError } from '@dunari/core/api/client';
import { useAuth } from '@dunari/core/auth/AuthContext';
import { ACCOUNT_TEXTS } from '@dunari/core/lib/account';
import { authValue, USER } from '../../testing/auth';
import { renderScreen } from '../../testing/render';
import { EmailNag } from './EmailNag';

jest.mock('@dunari/core/auth/AuthContext', () => ({ useAuth: jest.fn() }));
jest.mock('@dunari/core/api/auth', () => ({ resendConfirmation: jest.fn() }));

const resendButton = () =>
  screen.queryByRole('button', { name: ACCOUNT_TEXTS.resend });

function signedIn(emailVerified: boolean) {
  jest
    .mocked(useAuth)
    .mockReturnValue(
      authValue({ status: 'signedIn', user: { ...USER, emailVerified } }),
    );
}

beforeEach(() => jest.clearAllMocks());

describe('EmailNag', () => {
  it('says nothing to a confirmed account', async () => {
    signedIn(true);
    await renderScreen(<EmailNag />);

    expect(screen.queryByText(ACCOUNT_TEXTS.unconfirmed)).toBeNull();
  });

  it('resends the e-mail once and answers without saying whether it exists', async () => {
    signedIn(false);
    jest.mocked(resendConfirmation).mockResolvedValue(undefined);
    await renderScreen(<EmailNag />);
    expect(screen.getByText(ACCOUNT_TEXTS.unconfirmed)).toBeOnTheScreen();

    await fireEvent.press(screen.getByText(ACCOUNT_TEXTS.resend));

    expect(resendConfirmation).toHaveBeenCalledWith(USER.email);
    expect(await screen.findByText(ACCOUNT_TEXTS.resent)).toBeOnTheScreen();
    expect(resendButton()).toBeNull();
  });

  it('shows why the resend failed and keeps the button', async () => {
    signedIn(false);
    jest
      .mocked(resendConfirmation)
      .mockRejectedValue(new ApiError(429, 'Muitas tentativas.'));
    await renderScreen(<EmailNag />);

    await fireEvent.press(screen.getByText(ACCOUNT_TEXTS.resend));

    expect(await screen.findByText('Muitas tentativas.')).toBeOnTheScreen();
    expect(resendButton()).toBeEnabled();
  });

  it('goes away when closed', async () => {
    signedIn(false);
    await renderScreen(<EmailNag />);

    await fireEvent.press(screen.getByLabelText(ACCOUNT_TEXTS.closeNag));

    expect(screen.queryByText(ACCOUNT_TEXTS.unconfirmed)).toBeNull();
  });
});
