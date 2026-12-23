import { forgotPassword } from '@dunari/core/api/auth';
import { ACCOUNT_TEXTS } from '@dunari/core/lib/account';
import { navigate, PATHS } from '../../routes';
import { AuthCard, AuthLink } from './AuthCard';
import { EmailRequest } from './EmailRequest';

export function ForgotPassword() {
  return (
    <AuthCard title={ACCOUNT_TEXTS.forgotTitle} lead={ACCOUNT_TEXTS.forgotLead}>
      <EmailRequest
        request={forgotPassword}
        submitLabel={ACCOUNT_TEXTS.forgotSubmit}
        sentText={ACCOUNT_TEXTS.forgotSent}
      />
      <AuthLink
        label={ACCOUNT_TEXTS.backToSignIn}
        to={() => navigate(PATHS.signIn)}
      />
    </AuthCard>
  );
}
