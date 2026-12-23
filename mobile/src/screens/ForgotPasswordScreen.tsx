import { useState } from 'react';
import { forgotPassword } from '@dunari/core/api/auth';
import { useAccountRequest } from '@dunari/core/auth/useAccountRequest';
import { ACCOUNT_TEXTS, emailLooksValid } from '@dunari/core/lib/account';
import { AuthFrame } from '../components/AuthFrame';
import { Button } from '../components/Button';
import { EmailField } from '../components/EmailField';
import { Notice } from '../components/Notice';

export function ForgotPasswordScreen({ onSignIn }: { onSignIn: () => void }) {
  const [email, setEmail] = useState('');
  const { busy, done, error, send } = useAccountRequest(forgotPassword);
  const ready = emailLooksValid(email) && !busy;
  const submit = () => void send(email.trim());

  return (
    <AuthFrame
      title={ACCOUNT_TEXTS.forgotTitle}
      lead={ACCOUNT_TEXTS.forgotLead}
    >
      {done ? (
        <Notice
          text={ACCOUNT_TEXTS.forgotSent}
          tone="positive"
          icon="check-circle-outline"
        />
      ) : (
        <>
          <EmailField
            value={email}
            onChangeText={setEmail}
            returnKeyType="send"
            onSubmitEditing={ready ? submit : undefined}
          />
          {error ? (
            <Notice text={error} tone="negative" icon="alert-circle-outline" />
          ) : null}
          <Button
            label={ACCOUNT_TEXTS.forgotSubmit}
            onPress={submit}
            disabled={!ready}
            busy={busy}
          />
        </>
      )}
      <Button
        label={ACCOUNT_TEXTS.backToSignIn}
        onPress={onSignIn}
        variant="quiet"
      />
    </AuthFrame>
  );
}
