import { useEffect, useState } from 'react';
import { Button } from '@mantine/core';
import type {
  CreatedInvite,
  InviteView,
  SpaceView,
} from '@dunari/contracts/spaces';
import { errorMessage } from '@dunari/core/api/client';
import {
  createInvite,
  listInvites,
  revokeInvite,
} from '@dunari/core/api/spaces';
import { useRequest } from '@dunari/core/api/useRequest';
import {
  inviteExpiry,
  isFullSpace,
  MEMBER_TEXTS,
  writtenCode,
} from '@dunari/core/lib/members';
import { Info } from './Info';
import { Problem } from './Problem';

export function Invites({ space }: { space: SpaceView }) {
  const [invites, setInvites] = useState<InviteView[]>([]);
  const [created, setCreated] = useState<CreatedInvite | null>(null);
  const [copied, setCopied] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const { busy, error, run } = useRequest();

  useEffect(() => {
    let alive = true;
    listInvites(space.id).then(
      (list) => alive && setInvites(list),
      (failure: unknown) => alive && setLoadError(errorMessage(failure)),
    );
    return () => {
      alive = false;
    };
  }, [space.id]);

  const create = () =>
    run(async () => {
      const invite = await createInvite(space.id);
      setCreated(invite);
      setCopied(false);
      setInvites((list) => [
        ...list,
        { id: invite.id, expiresAt: invite.expiresAt },
      ]);
    });

  const revoke = (inviteId: string) =>
    run(async () => {
      await revokeInvite(space.id, inviteId);
      setInvites((list) => list.filter(({ id }) => id !== inviteId));
      setCreated((shown) => (shown?.id === inviteId ? null : shown));
    });

  const copy = (code: string) =>
    navigator.clipboard.writeText(writtenCode(code)).then(
      () => setCopied(true),
      () => undefined,
    );

  return (
    <section aria-label={MEMBER_TEXTS.invite}>
      <div className="dunari-explained">
        <p className="dunari-eyebrow">{MEMBER_TEXTS.invite}</p>
        <Info about={MEMBER_TEXTS.invite} text={MEMBER_TEXTS.inviteLead} />
      </div>
      {created && (
        <>
          <div className="dunari-goal-preview" data-ready>
            <span>
              <small>{MEMBER_TEXTS.inviteCode}</small>
              <output
                className="dunari-invite-code"
                aria-label={MEMBER_TEXTS.inviteCode}
              >
                {writtenCode(created.code)}
              </output>
            </span>
            {'clipboard' in navigator && (
              <Button
                variant="default"
                size="compact-md"
                onClick={() => void copy(created.code)}
              >
                {copied ? MEMBER_TEXTS.copied : MEMBER_TEXTS.copy}
              </Button>
            )}
          </div>
          <p className="dunari-caption">{MEMBER_TEXTS.inviteOnce}</p>
        </>
      )}
      {isFullSpace(space) ? (
        <p className="dunari-caption">{MEMBER_TEXTS.full}</p>
      ) : (
        <div className="dunari-modal-footer">
          <Button
            variant={created ? 'default' : 'filled'}
            disabled={busy}
            onClick={() => void create()}
          >
            {MEMBER_TEXTS.newInvite}
          </Button>
        </div>
      )}
      <Problem text={error ?? loadError} />
      {invites.length > 0 && (
        <>
          <p className="dunari-eyebrow">{MEMBER_TEXTS.pending}</p>
          <ul className="dunari-plain-rows" aria-label={MEMBER_TEXTS.pending}>
            {invites.map((invite) => (
              <li key={invite.id}>
                <span>{inviteExpiry(invite)}</span>
                <button
                  type="button"
                  className="dunari-link"
                  aria-label={`${MEMBER_TEXTS.revoke}: ${inviteExpiry(invite)}`}
                  disabled={busy}
                  onClick={() => void revoke(invite.id)}
                >
                  {MEMBER_TEXTS.revoke}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
