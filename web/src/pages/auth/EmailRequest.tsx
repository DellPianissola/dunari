import { type FormEvent, useState } from 'react';
import { Button, TextInput } from '@mantine/core';
import { useAccountRequest } from '@dunari/core/auth/useAccountRequest';
import { ACCOUNT_TEXTS, emailLooksValid } from '@dunari/core/lib/account';

interface Props {
  request(email: string): Promise<void>;
  submitLabel: string;
  sentText: string;
  startsWith?: string;
}

export function EmailRequest({
  request,
  submitLabel,
  sentText,
  startsWith = '',
}: Props) {
  const [email, setEmail] = useState(startsWith);
  const { busy, done, error, send } = useAccountRequest(request);

  if (done) {
    return (
      <p role="status" className="dunari-auth-notice">
        {sentText}
      </p>
    );
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void send(email.trim());
  }

  return (
    <form className="dunari-auth-form" onSubmit={submit} noValidate>
      <TextInput
        label={ACCOUNT_TEXTS.email}
        type="email"
        autoComplete="email"
        size="md"
        value={email}
        onChange={(event) => setEmail(event.currentTarget.value)}
      />
      {error && (
        <p role="alert" className="dunari-auth-error">
          {error}
        </p>
      )}
      <Button
        type="submit"
        size="md"
        disabled={!emailLooksValid(email)}
        loading={busy}
      >
        {submitLabel}
      </Button>
    </form>
  );
}
