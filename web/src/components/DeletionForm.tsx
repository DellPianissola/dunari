import { type FormEvent, useState } from 'react';
import { Button, PasswordInput } from '@mantine/core';
import { useRequest } from '@dunari/core/api/useRequest';
import { ACCOUNT_TEXTS } from '@dunari/core/lib/account';
import {
  DELETION_PASSWORD,
  DELETION_TEXTS,
  type DeletionTarget,
} from '@dunari/core/lib/deletion';
import { Problem } from './Problem';

export function DeletionForm({
  target,
  onDelete,
  onCancel,
}: {
  target: DeletionTarget;
  onDelete(password: string): Promise<void>;
  onCancel(): void;
}) {
  const [password, setPassword] = useState('');
  const { busy, error, run } = useRequest();
  const { consequences, confirm } = DELETION_TEXTS[target];

  function submit(event: FormEvent) {
    event.preventDefault();
    if (password && !busy) void run(() => onDelete(password));
  }

  return (
    <form className="dunari-form" onSubmit={submit} noValidate>
      {consequences.map((text) => (
        <p key={text} className="dunari-caption">
          {text}
        </p>
      ))}
      <PasswordInput
        label={DELETION_PASSWORD}
        autoComplete="current-password"
        size="md"
        value={password}
        onChange={(event) => setPassword(event.currentTarget.value)}
      />
      <Problem text={error} />
      <div className="dunari-modal-footer">
        <Button variant="default" disabled={busy} onClick={onCancel}>
          {ACCOUNT_TEXTS.cancel}
        </Button>
        <Button type="submit" color="red" disabled={!password} loading={busy}>
          {confirm}
        </Button>
      </div>
    </form>
  );
}
