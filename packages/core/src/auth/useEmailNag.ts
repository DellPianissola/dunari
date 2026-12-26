import { useState } from 'react';
import { resendConfirmation } from '../api/auth';
import { ACCOUNT_TEXTS } from '../lib/account';
import { useAuth } from './AuthContext';
import { useAccountRequest } from './useAccountRequest';

export interface EmailNag {
  text: string;
  failed: boolean;
  busy: boolean;
  resend: (() => void) | null;
  close: () => void;
}

export function useEmailNag(): EmailNag | null {
  const { user } = useAuth();
  const { busy, done, error, send } = useAccountRequest(resendConfirmation);
  const [closed, setClosed] = useState(false);

  if (closed || user?.emailVerified !== false) return null;
  const { email } = user;
  return {
    text: error ?? (done ? ACCOUNT_TEXTS.resent : ACCOUNT_TEXTS.unconfirmed),
    failed: error !== null,
    busy,
    resend: done ? null : () => void send(email),
    close: () => setClosed(true),
  };
}
