import { type FormEvent, useState } from 'react';
import { Button, PasswordInput, TextInput } from '@mantine/core';
import { IconCheck, IconCircle } from '@tabler/icons-react';
import { errorMessage } from '@dunari/core/api/client';
import {
  SignedUpWithoutSessionError,
  useAuth,
} from '@dunari/core/auth/AuthContext';
import { ACCOUNT_TEXTS, emailLooksValid } from '@dunari/core/lib/account';
import { passwordAccepted, passwordChecks } from '@dunari/core/lib/password';
import { navigate, PATHS } from '../../routes';
import { ICON_SIZE } from '../../theme';
import { AuthLayout } from './AuthLayout';

export function SignUpPage() {
  const { signUp } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const ready =
    name.trim().length > 0 &&
    emailLooksValid(email) &&
    passwordAccepted(password);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await signUp({ name, email, password });
    } catch (failure) {
      if (failure instanceof SignedUpWithoutSessionError) {
        navigate(PATHS.signIn, { notice: ACCOUNT_TEXTS.createdButSignedOut });
        return;
      }
      setError(errorMessage(failure));
      setBusy(false);
    }
  }

  return (
    <AuthLayout>
      <h2>{ACCOUNT_TEXTS.signUpTitle}</h2>
      <p>{ACCOUNT_TEXTS.signUpLead}</p>
      <form className="dunari-auth-form" onSubmit={submit} noValidate>
        <TextInput
          label={ACCOUNT_TEXTS.name}
          autoComplete="name"
          size="md"
          value={name}
          onChange={(event) => setName(event.currentTarget.value)}
        />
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
          autoComplete="new-password"
          size="md"
          value={password}
          onChange={(event) => setPassword(event.currentTarget.value)}
        />
        <ul className="dunari-checklist">
          {passwordChecks(password).map((check) => (
            <li key={check.label} data-met={check.met || undefined}>
              {check.met ? (
                <IconCheck aria-hidden size={ICON_SIZE.xs} />
              ) : (
                <IconCircle aria-hidden size={ICON_SIZE.xs} />
              )}
              {check.label}
            </li>
          ))}
        </ul>
        {error && (
          <p role="alert" className="dunari-auth-error">
            {error}
          </p>
        )}
        <Button type="submit" size="md" disabled={!ready} loading={busy}>
          {ACCOUNT_TEXTS.signUp}
        </Button>
        <button
          type="button"
          className="dunari-auth-switch"
          onClick={() => navigate(PATHS.signIn)}
        >
          {ACCOUNT_TEXTS.toSignIn}
        </button>
      </form>
    </AuthLayout>
  );
}
