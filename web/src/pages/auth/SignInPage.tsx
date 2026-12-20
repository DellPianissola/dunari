import { type FormEvent, useEffect, useState } from 'react';
import { Button, PasswordInput, TextInput } from '@mantine/core';
import { errorMessage } from '@dunari/core/api/client';
import { useAuth } from '@dunari/core/auth/AuthContext';
import { ACCOUNT_TEXTS, emailLooksValid } from '@dunari/core/lib/account';
import { forgetNotice, navigate, notice, PATHS } from '../../routes';
import { AuthLayout } from './AuthLayout';

export function SignInPage() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [welcome, setWelcome] = useState(notice);
  const ready = emailLooksValid(email) && password.length > 0;

  useEffect(forgetNotice, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setWelcome(null);
    try {
      await signIn(email, password);
    } catch (failure) {
      setError(errorMessage(failure));
      setBusy(false);
    }
  }

  return (
    <AuthLayout>
      <h2>{ACCOUNT_TEXTS.signInTitle}</h2>
      <p>{ACCOUNT_TEXTS.signInLead}</p>
      <form className="dunari-auth-form" onSubmit={submit} noValidate>
        {welcome && (
          <p role="status" className="dunari-auth-notice">
            {welcome}
          </p>
        )}
        <TextInput
          label={ACCOUNT_TEXTS.email}
          type="email"
          autoComplete="email"
          size="md"
          value={email}
          onChange={(event) => setEmail(event.currentTarget.value)}
        />
        <PasswordInput
          label={ACCOUNT_TEXTS.password}
          autoComplete="current-password"
          size="md"
          value={password}
          onChange={(event) => setPassword(event.currentTarget.value)}
        />
        {error && (
          <p role="alert" className="dunari-auth-error">
            {error}
          </p>
        )}
        <Button type="submit" size="md" disabled={!ready} loading={busy}>
          {ACCOUNT_TEXTS.signIn}
        </Button>
        <button
          type="button"
          className="dunari-auth-switch"
          onClick={() => navigate(PATHS.signUp)}
        >
          {ACCOUNT_TEXTS.toSignUp}
        </button>
      </form>
    </AuthLayout>
  );
}
