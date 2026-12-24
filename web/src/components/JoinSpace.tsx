import { type FormEvent, useState } from 'react';
import { Button, TextInput } from '@mantine/core';
import { redeemInvite } from '@dunari/core/api/spaces';
import { useRequest } from '@dunari/core/api/useRequest';
import { MEMBER_TEXTS, normalizeInviteCode } from '@dunari/core/lib/members';
import { useSpaces } from '@dunari/core/sync/SpaceContext';
import { webConfig } from '../runtime';
import { Problem } from './Problem';

export function JoinSpace({
  blocked,
  onClose,
}: {
  blocked: boolean;
  onClose(): void;
}) {
  const { switchSpace } = useSpaces();
  const [value, setValue] = useState('');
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
      <form className="dunari-form" onSubmit={submit} noValidate>
        <TextInput
          label={MEMBER_TEXTS.code}
          placeholder={MEMBER_TEXTS.codePlaceholder}
          size="md"
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          value={value}
          onChange={(event) => setValue(event.currentTarget.value)}
        />
        <Problem text={error} />
        <div className="dunari-modal-footer">
          <Button type="submit" disabled={!code || busy || blocked}>
            {code ? MEMBER_TEXTS.redeem : MEMBER_TEXTS.codeInvalid}
          </Button>
        </div>
      </form>
    </section>
  );
}
