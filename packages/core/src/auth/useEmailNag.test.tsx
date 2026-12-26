/** @jest-environment jsdom */
import { act, renderHook, waitFor } from '@testing-library/react';
import { resendConfirmation } from '../api/auth';
import { ApiError } from '../api/client';
import { ACCOUNT_TEXTS } from '../lib/account';
import { useAuth } from './AuthContext';
import { useEmailNag } from './useEmailNag';

jest.mock('./AuthContext', () => ({ useAuth: jest.fn() }));
jest.mock('../api/auth', () => ({ resendConfirmation: jest.fn() }));

const USER = {
  id: 'u1',
  name: 'Paul',
  email: 'paul@dunari.test',
  emailVerified: false,
};

function signedInAs(user: typeof USER | null) {
  jest.mocked(useAuth).mockReturnValue({ user } as ReturnType<typeof useAuth>);
}

describe('useEmailNag', () => {
  beforeEach(() => jest.clearAllMocks());

  it('stays quiet for a confirmed account and for nobody', () => {
    signedInAs({ ...USER, emailVerified: true });
    expect(renderHook(() => useEmailNag()).result.current).toBeNull();

    signedInAs(null);
    expect(renderHook(() => useEmailNag()).result.current).toBeNull();
  });

  it('asks an unconfirmed account to confirm and resends once', async () => {
    signedInAs(USER);
    jest.mocked(resendConfirmation).mockResolvedValue(undefined);
    const { result } = renderHook(() => useEmailNag());
    expect(result.current).toMatchObject({
      text: ACCOUNT_TEXTS.unconfirmed,
      failed: false,
      busy: false,
    });

    act(() => result.current?.resend?.());

    await waitFor(() =>
      expect(result.current?.text).toBe(ACCOUNT_TEXTS.resent),
    );
    expect(resendConfirmation).toHaveBeenCalledWith(USER.email);
    expect(result.current?.resend).toBeNull();
  });

  it('shows why the resend failed and lets it be tried again', async () => {
    signedInAs(USER);
    jest
      .mocked(resendConfirmation)
      .mockRejectedValue(new ApiError(429, 'Muitas tentativas.'));
    const { result } = renderHook(() => useEmailNag());

    act(() => result.current?.resend?.());

    await waitFor(() => expect(result.current?.failed).toBe(true));
    expect(result.current?.text).toBe('Muitas tentativas.');
    expect(result.current?.resend).not.toBeNull();
  });

  it('goes away when closed', () => {
    signedInAs(USER);
    const { result } = renderHook(() => useEmailNag());

    act(() => result.current?.close());

    expect(result.current).toBeNull();
  });

  it('goes away once the account is confirmed', () => {
    signedInAs(USER);
    const { result, rerender } = renderHook(() => useEmailNag());
    expect(result.current).not.toBeNull();

    signedInAs({ ...USER, emailVerified: true });
    rerender();

    expect(result.current).toBeNull();
  });
});
