import { useEffect, useRef } from 'react';
import { Button } from '@mantine/core';
import { confirmEmail, resendConfirmation } from '@dunari/core/api/auth';
import { useAuth } from '@dunari/core/auth/AuthContext';
import { useAccountRequest } from '@dunari/core/auth/useAccountRequest';
import { ACCOUNT_TEXTS } from '@dunari/core/lib/account';
import { navigate, PATHS } from '../../routes';
import { AuthCard, AuthLink } from './AuthCard';
import { EmailRequest } from './EmailRequest';
import { useLinkToken } from './useLinkToken';

export function ConfirmEmail() {
  const { status, user, refreshUser } = useAuth();
  const token = useLinkToken();
  const { done, error, send } = useAccountRequest(confirmEmail);
  const started = useRef(false);
  const signedIn = status === 'signedIn';
  const refused = token ? error : ACCOUNT_TEXTS.linkInvalid;

  useEffect(() => {
    if (!token || started.current) return;
    started.current = true;
    void send(token).then((confirmed) => {
      if (confirmed && signedIn) return refreshUser().catch(() => undefined);
    });
  }, [token, send, signedIn, refreshUser]);

  const leave = () => navigate(PATHS.month);

  if (done) {
    return (
      <AuthCard title={ACCOUNT_TEXTS.confirmTitle}>
        <p role="status" className="dunari-auth-notice">
          {ACCOUNT_TEXTS.confirmed}
        </p>
        <Button size="md" onClick={leave}>
          {ACCOUNT_TEXTS.continue}
        </Button>
      </AuthCard>
    );
  }
  if (refused) {
    return (
      <AuthCard
        title={ACCOUNT_TEXTS.confirmTitle}
        lead={ACCOUNT_TEXTS.resendLead}
      >
        <p role="alert" className="dunari-auth-error">
          {refused}
        </p>
        <EmailRequest
          request={resendConfirmation}
          submitLabel={ACCOUNT_TEXTS.resend}
          sentText={ACCOUNT_TEXTS.resent}
          startsWith={user?.email}
        />
        <AuthLink
          label={signedIn ? ACCOUNT_TEXTS.continue : ACCOUNT_TEXTS.backToSignIn}
          to={leave}
        />
      </AuthCard>
    );
  }
  return (
    <AuthCard title={ACCOUNT_TEXTS.confirmTitle}>
      <p role="status" className="dunari-auth-lead">
        {ACCOUNT_TEXTS.confirming}
      </p>
    </AuthCard>
  );
}
