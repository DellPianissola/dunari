import { type FormEvent, useState } from 'react';
import { Button, TextInput } from '@mantine/core';
import { redeemInvite } from '@dunari/core/api/spaces';
import { useRequest } from '@dunari/core/api/useRequest';
import {
  MEMBER_TEXTS,
  normalizeInviteCode,
  writtenCode,
} from '@dunari/core/lib/members';
import { useSpaces } from '@dunari/core/sync/SpaceContext';
import { webConfig } from '../runtime';
import { Problem } from './Problem';

export function JoinSpace({
  blocked,
  invite,
  onClose,
}: {
  blocked: boolean;
  invite?: string | null;
  onClose(): void;
}) {
  const { switchSpace } = useSpaces();
  const [value, setValue] = useState(invite ? writtenCode(invite) : '');
  const { busy, error, run } = useRequest();
  const code = normalizeInviteCode(value);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!code || blocked) return;
    void run(async () => {
      const joined = await redeemInvite(code);
      webConfig.notify(MEMBER_TEXTS.joined, joined.name);
      switchSpace(joined.id);
      onClose();
    });
  }

  return (
    <section aria-label={MEMBER_TEXTS.join}>
      <p className="dunari-eyebrow">{MEMBER_TEXTS.join}</p>
      <form className="dunari-join" onSubmit={submit} noValidate>
        <TextInput
          aria-label={MEMBER_TEXTS.code}
          placeholder={MEMBER_TEXTS.codePlaceholder}
          size="md"
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          value={value}
          onChange={(event) => setValue(event.currentTarget.value)}
        />
        <Button
          type="submit"
          size="md"
          data-autofocus={invite && !blocked ? true : undefined}
          disabled={!code || busy || blocked}
        >
          {MEMBER_TEXTS.redeem}
        </Button>
      </form>
      <Problem text={error} />
    </section>
  );
}
