import { type FormEvent, useState } from 'react';
import { Button, PasswordInput } from '@mantine/core';
import { resetPassword } from '@dunari/core/api/auth';
import { useAuth } from '@dunari/core/auth/AuthContext';
import { useAccountRequest } from '@dunari/core/auth/useAccountRequest';
import { ACCOUNT_TEXTS } from '@dunari/core/lib/account';
import { passwordAccepted } from '@dunari/core/lib/password';
import { navigate, PATHS } from '../../routes';
import { AuthCard, AuthLink } from './AuthCard';
import { PasswordChecklist } from './PasswordChecklist';
import { useLinkToken } from './useLinkToken';

export function ResetPassword() {
  const { status, signOut } = useAuth();
  const token = useLinkToken();
  const [password, setPassword] = useState('');
  const { busy, error, send } = useAccountRequest(resetPassword);
  const askAgain = (
    <AuthLink
      label={ACCOUNT_TEXTS.toForgot}
      to={() => navigate(PATHS.forgotPassword)}
    />
  );

  if (!token) {
    return (
      <AuthCard title={ACCOUNT_TEXTS.resetTitle}>
        <p role="alert" className="dunari-auth-error">
          {ACCOUNT_TEXTS.linkInvalid}
        </p>
        {askAgain}
      </AuthCard>
    );
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!token || !(await send(token, password))) return;
    if (status === 'signedIn') await signOut();
    navigate(PATHS.signIn, { passwordReset: true });
  }

  return (
    <AuthCard title={ACCOUNT_TEXTS.resetTitle} lead={ACCOUNT_TEXTS.resetLead}>
      <form className="dunari-auth-form" onSubmit={submit} noValidate>
        <PasswordInput
          label={ACCOUNT_TEXTS.newPassword}
          autoComplete="new-password"
          size="md"
          value={password}
          onChange={(event) => setPassword(event.currentTarget.value)}
        />
        <PasswordChecklist password={password} />
        {error && (
          <p role="alert" className="dunari-auth-error">
            {error}
          </p>
        )}
        <Button
          type="submit"
          size="md"
          disabled={!passwordAccepted(password)}
          loading={busy}
        >
          {ACCOUNT_TEXTS.resetSubmit}
        </Button>
      </form>
      {askAgain}
    </AuthCard>
  );
}
