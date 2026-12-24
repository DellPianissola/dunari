import { useRef, useState } from 'react';
import { errorMessage } from '@dunari/core/api/client';
import {
  SignedUpWithoutSessionError,
  useAuth,
} from '@dunari/core/auth/AuthContext';
import { ACCOUNT_TEXTS, emailLooksValid } from '@dunari/core/lib/account';
import { passwordAccepted } from '@dunari/core/lib/password';
import { AuthFrame } from '../components/AuthFrame';
import { Button } from '../components/Button';
import { EmailField } from '../components/EmailField';
import { Notice } from '../components/Notice';
import { PasswordChecklist } from '../components/PasswordChecklist';
import { PasswordField } from '../components/PasswordField';
import { SignUpConsent } from '../components/SignUpConsent';
import { TextField, type TextFieldRef } from '../components/TextField';

interface Props {
  onSignIn: (notice: string | null) => void;
}

export function SignUpScreen({ onSignIn }: Props) {
  const { signUp } = useAuth();
  const emailInput = useRef<TextFieldRef>(null);
  const passwordInput = useRef<TextFieldRef>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const ready =
    name.trim().length > 0 &&
    emailLooksValid(email) &&
    passwordAccepted(password) &&
    !busy;

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await signUp({ name: name.trim(), email: email.trim(), password });
    } catch (failure) {
      if (failure instanceof SignedUpWithoutSessionError) {
        onSignIn(ACCOUNT_TEXTS.createdButSignedOut);
        return;
      }
      setError(errorMessage(failure));
      setBusy(false);
    }
  };

  return (
    <AuthFrame
      title={ACCOUNT_TEXTS.signUpTitle}
      lead={ACCOUNT_TEXTS.signUpLead}
    >
      <TextField
        label={ACCOUNT_TEXTS.name}
        value={name}
        onChangeText={setName}
        autoCapitalize="words"
        autoComplete="name"
        textContentType="name"
        next={emailInput}
      />
      <EmailField
        ref={emailInput}
        value={email}
        onChangeText={setEmail}
        next={passwordInput}
      />
      <PasswordField
        ref={passwordInput}
        value={password}
        onChangeText={setPassword}
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="go"
        onSubmitEditing={ready ? submit : undefined}
      />
      <PasswordChecklist password={password} />
      <SignUpConsent />
      {error ? (
        <Notice text={error} tone="negative" icon="alert-circle-outline" />
      ) : null}
      <Button
        label={ACCOUNT_TEXTS.signUp}
        onPress={submit}
        disabled={!ready}
        busy={busy}
      />
      <Button
        label={ACCOUNT_TEXTS.toSignIn}
        onPress={() => onSignIn(null)}
        variant="quiet"
      />
    </AuthFrame>
  );
}
