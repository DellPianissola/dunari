import { useState } from 'react';
import { useRequest } from '@dunari/core/api/useRequest';
import { ACCOUNT_TEXTS } from '@dunari/core/lib/account';
import {
  DELETION_PASSWORD,
  DELETION_TEXTS,
  type DeletionTarget,
} from '@dunari/core/lib/deletion';
import { Button } from './Button';
import { MutedLine } from './Card';
import { Notice } from './Notice';
import { PasswordField } from './PasswordField';
import { SheetBody, SheetFooter } from './Sheet';

interface Props {
  target: DeletionTarget;
  onDelete: (password: string) => Promise<void>;
  onCancel: () => void;
}

export function Deletion({ target, onDelete, onCancel }: Props) {
  const [password, setPassword] = useState('');
  const { busy, error, run } = useRequest();
  const { consequences, confirm } = DELETION_TEXTS[target];

  return (
    <>
      <SheetBody>
        {consequences.map((text) => (
          <MutedLine key={text} text={text} />
        ))}
        <PasswordField
          label={DELETION_PASSWORD}
          value={password}
          onChangeText={setPassword}
          autoComplete="current-password"
          textContentType="password"
        />
        {error ? (
          <Notice text={error} tone="negative" icon="alert-circle-outline" />
        ) : null}
      </SheetBody>
      <SheetFooter>
        <Button
          label={confirm}
          onPress={() => void run(() => onDelete(password))}
          variant="danger"
          icon="trash-can-outline"
          busy={busy}
          disabled={!password}
        />
        <Button
          label={ACCOUNT_TEXTS.cancel}
          onPress={onCancel}
          variant="quiet"
          disabled={busy}
        />
      </SheetFooter>
    </>
  );
}
