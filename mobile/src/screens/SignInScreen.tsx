import { useRef, useState } from 'react';
import { errorMessage } from '@dunari/core/api/client';
import { useAuth } from '@dunari/core/auth/AuthContext';
import { ACCOUNT_TEXTS, emailLooksValid } from '@dunari/core/lib/account';
import { AuthFrame } from '../components/AuthFrame';
import { Button } from '../components/Button';
import { EmailField } from '../components/EmailField';
import { Notice } from '../components/Notice';
import { PasswordField } from '../components/PasswordField';
import type { TextFieldRef } from '../components/TextField';

interface Props {
  notice: string | null;
  onSignUp: () => void;
  onForgot: () => void;
}

export function SignInScreen({ notice, onSignUp, onForgot }: Props) {
  const { signIn } = useAuth();
  const passwordInput = useRef<TextFieldRef>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const ready = emailLooksValid(email) && password.length > 0 && !busy;

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await signIn(email.trim(), password);
    } catch (failure) {
      setError(errorMessage(failure));
      setBusy(false);
    }
  };

  return (
    <AuthFrame
      title={ACCOUNT_TEXTS.signInTitle}
      lead={ACCOUNT_TEXTS.signInLead}
    >
      {notice ? (
        <Notice text={notice} tone="positive" icon="check-circle-outline" />
      ) : null}
      <EmailField value={email} onChangeText={setEmail} next={passwordInput} />
      <PasswordField
        ref={passwordInput}
        value={password}
        onChangeText={setPassword}
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={ready ? submit : undefined}
      />
      {error ? (
        <Notice text={error} tone="negative" icon="alert-circle-outline" />
      ) : null}
      <Button
        label={ACCOUNT_TEXTS.signIn}
        onPress={submit}
        disabled={!ready}
        busy={busy}
      />
      <Button
        label={ACCOUNT_TEXTS.toSignUp}
        onPress={onSignUp}
        variant="quiet"
      />
      <Button
        label={ACCOUNT_TEXTS.toForgot}
        onPress={onForgot}
        variant="quiet"
      />
    </AuthFrame>
  );
}
