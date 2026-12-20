import { type FormEvent, type ReactNode, useRef, useState } from 'react';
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
import { useFlip } from './useFlip';

export type AuthMode = 'signIn' | 'signUp';

function Reveal({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <div className="dunari-reveal" data-open={open || undefined} inert={!open}>
      <div>{children}</div>
    </div>
  );
}

function Swap({ signUp, texts }: { signUp: boolean; texts: [string, string] }) {
  return (
    <span className="dunari-swap">
      {texts.map((text, index) => {
        const shown = signUp === (index === 1);
        return (
          <span key={text} data-shown={shown || undefined} aria-hidden={!shown}>
            {text}
          </span>
        );
      })}
    </span>
  );
}

export function AuthForm({ mode }: { mode: AuthMode }) {
  const { signIn, signUp } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [welcome, setWelcome] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const creating = mode === 'signUp';
  const surface = useRef<HTMLSpanElement>(null);
  const form = useRef<HTMLFormElement>(null);
  useFlip(surface, form, mode);
  const ready =
    emailLooksValid(email) &&
    (creating
      ? name.trim().length > 0 && passwordAccepted(password)
      : password.length > 0);

  function switchMode() {
    setError(null);
    setWelcome(null);
    navigate(creating ? PATHS.signIn : PATHS.signUp);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setWelcome(null);
    try {
      await (creating
        ? signUp({ name, email, password })
        : signIn(email, password));
    } catch (failure) {
      setBusy(false);
      if (failure instanceof SignedUpWithoutSessionError) {
        setWelcome(ACCOUNT_TEXTS.createdButSignedOut);
        navigate(PATHS.signIn);
        return;
      }
      setError(errorMessage(failure));
    }
  }

  return (
    <>
      <span ref={surface} aria-hidden className="dunari-auth-card-surface" />
      <h2>
        <Swap
          signUp={creating}
          texts={[ACCOUNT_TEXTS.signInTitle, ACCOUNT_TEXTS.signUpTitle]}
        />
      </h2>
      <p className="dunari-auth-lead">
        <Swap
          signUp={creating}
          texts={[ACCOUNT_TEXTS.signInLead, ACCOUNT_TEXTS.signUpLead]}
        />
      </p>
      <form
        ref={form}
        className="dunari-auth-form"
        onSubmit={submit}
        noValidate
      >
        {welcome && (
          <p role="status" className="dunari-auth-notice">
            {welcome}
          </p>
        )}
        <Reveal open={creating}>
          <TextInput
            label={ACCOUNT_TEXTS.name}
            autoComplete="name"
            size="md"
            value={name}
            onChange={(event) => setName(event.currentTarget.value)}
          />
        </Reveal>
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
          autoComplete={creating ? 'new-password' : 'current-password'}
          size="md"
          value={password}
          onChange={(event) => setPassword(event.currentTarget.value)}
        />
        <Reveal open={creating}>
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
        </Reveal>
        {error && (
          <p role="alert" className="dunari-auth-error">
            {error}
          </p>
        )}
        <Button type="submit" size="md" disabled={!ready} loading={busy}>
          <Swap
            signUp={creating}
            texts={[ACCOUNT_TEXTS.signIn, ACCOUNT_TEXTS.signUp]}
          />
        </Button>
        <button
          type="button"
          className="dunari-auth-switch"
          onClick={switchMode}
        >
          <Swap
            signUp={creating}
            texts={[ACCOUNT_TEXTS.toSignUp, ACCOUNT_TEXTS.toSignIn]}
          />
        </button>
      </form>
    </>
  );
}
