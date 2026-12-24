import { type FormEvent, useEffect, useState } from 'react';
import { Button, Modal, TextInput } from '@mantine/core';
import type {
  CreatedInvite,
  InviteView,
  SpaceMemberView,
  SpaceView,
} from '@dunari/contracts/spaces';
import { errorMessage } from '@dunari/core/api/client';
import {
  createInvite,
  deleteSpace,
  endMembership,
  listInvites,
  redeemInvite,
  revokeInvite,
  transferOwnership,
} from '@dunari/core/api/spaces';
import { useRequest } from '@dunari/core/api/useRequest';
import { useAuth } from '@dunari/core/auth/AuthContext';
import { ACCOUNT_TEXTS } from '@dunari/core/lib/account';
import { DELETION_TEXTS } from '@dunari/core/lib/deletion';
import {
  inviteExpiry,
  isFullSpace,
  isOwner,
  leaveRefusal,
  MEMBER_TEXTS,
  memberRows,
  normalizeInviteCode,
  writtenCode,
  unsentHold,
} from '@dunari/core/lib/members';
import { useSpace, useSpaces } from '@dunari/core/sync/SpaceContext';
import { webConfig } from '../runtime';
import { DeletionForm } from './DeletionForm';
import { Info } from './Info';
import { Problem } from './Problem';

type AskKind = 'remove' | 'transfer' | 'leave';

interface Ask {
  kind: AskKind;
  member: SpaceMemberView;
}

const ASKS: Record<AskKind, { title: string; hint: string; confirm: string }> =
  {
    remove: {
      title: MEMBER_TEXTS.remove,
      hint: MEMBER_TEXTS.removeHint,
      confirm: MEMBER_TEXTS.confirmRemove,
    },
    transfer: {
      title: MEMBER_TEXTS.transfer,
      hint: MEMBER_TEXTS.transferHint,
      confirm: MEMBER_TEXTS.confirmTransfer,
    },
    leave: {
      title: MEMBER_TEXTS.leave,
      hint: MEMBER_TEXTS.leaveHint,
      confirm: MEMBER_TEXTS.confirmLeave,
    },
  };

function Confirmation({
  ask,
  onBack,
  onClose,
}: {
  ask: Ask;
  onBack(): void;
  onClose(): void;
}) {
  const { current, refreshSpaces } = useSpaces();
  const { busy, error, run } = useRequest();
  const { hint, confirm } = ASKS[ask.kind];

  const send = () =>
    run(async () => {
      if (ask.kind === 'transfer') {
        await transferOwnership(current.id, ask.member.userId);
      } else {
        await endMembership(current.id, ask.member.userId);
      }
      await refreshSpaces();
      if (ask.kind === 'leave') onClose();
      else onBack();
    });

  return (
    <div className="dunari-form">
      {ask.kind !== 'leave' && <strong>{ask.member.name}</strong>}
      <p className="dunari-caption">{hint}</p>
      <Problem text={error} />
      <div className="dunari-modal-footer">
        <Button variant="default" autoFocus disabled={busy} onClick={onBack}>
          {ACCOUNT_TEXTS.cancel}
        </Button>
        <Button color="red" disabled={busy} onClick={() => void send()}>
          {confirm}
        </Button>
      </div>
    </div>
  );
}

function Invites({ space }: { space: SpaceView }) {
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

function Join({ blocked, onClose }: { blocked: boolean; onClose(): void }) {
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

function SpaceDeletion({
  onBack,
  onClose,
}: {
  onBack(): void;
  onClose(): void;
}) {
  const { current, refreshSpaces } = useSpaces();
  return (
    <DeletionForm
      target="space"
      onDelete={async (password) => {
        await deleteSpace(current.id, password);
        onClose();
        await refreshSpaces();
      }}
      onCancel={onBack}
    />
  );
}

function Overview({
  onAsk,
  onDelete,
  onClose,
}: {
  onAsk(ask: Ask): void;
  onDelete(): void;
  onClose(): void;
}) {
  const { user } = useAuth();
  const { pending } = useSpace();
  const { spaces, current, switchSpace } = useSpaces();
  const unsent = unsentHold(pending);
  const blocked = unsent !== null;
  const refusal = leaveRefusal(current);

  return (
    <div className="dunari-members">
      {unsent && (
        <p role="status" className="dunari-caption">
          {unsent}
        </p>
      )}
      <section aria-label={MEMBER_TEXTS.open}>
        <ul className="dunari-plain-rows" aria-label={MEMBER_TEXTS.open}>
          {memberRows(current, user?.id ?? '').map(
            ({ member, self, caption, manageable }) => (
              <li key={member.userId}>
                <span>
                  <span className="dunari-ledger-name">
                    <strong>{member.name}</strong>
                    {caption && <small>{caption}</small>}
                  </span>
                </span>
                {manageable && (
                  <>
                    <button
                      type="button"
                      className="dunari-link"
                      aria-label={`${MEMBER_TEXTS.transfer}: ${member.name}`}
                      onClick={() => onAsk({ kind: 'transfer', member })}
                    >
                      {MEMBER_TEXTS.transfer}
                    </button>
                    <button
                      type="button"
                      className="dunari-link"
                      aria-label={`${MEMBER_TEXTS.remove}: ${member.name}`}
                      onClick={() => onAsk({ kind: 'remove', member })}
                    >
                      {MEMBER_TEXTS.remove}
                    </button>
                  </>
                )}
                {self && !refusal && (
                  <button
                    type="button"
                    className="dunari-link"
                    disabled={blocked}
                    onClick={() => onAsk({ kind: 'leave', member })}
                  >
                    {MEMBER_TEXTS.leave}
                  </button>
                )}
              </li>
            ),
          )}
        </ul>
        {refusal && <p className="dunari-caption">{refusal}</p>}
      </section>
      {isOwner(current) && <Invites space={current} />}
      <Join blocked={blocked} onClose={onClose} />
      {spaces.length > 1 && (
        <section aria-label={MEMBER_TEXTS.spaces}>
          <p className="dunari-eyebrow">{MEMBER_TEXTS.spaces}</p>
          <ul className="dunari-plain-rows">
            {spaces.map((space) => (
              <li key={space.id}>
                <span>
                  <span className="dunari-ledger-name">
                    <strong>{space.name}</strong>
                    {space.id === current.id && (
                      <small>{MEMBER_TEXTS.current}</small>
                    )}
                  </span>
                </span>
                {space.id !== current.id && (
                  <button
                    type="button"
                    className="dunari-link"
                    aria-label={`${MEMBER_TEXTS.switchTo}: ${space.name}`}
                    disabled={blocked}
                    onClick={() => {
                      switchSpace(space.id);
                      onClose();
                    }}
                  >
                    {MEMBER_TEXTS.switchTo}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      {isOwner(current) && (
        <button type="button" className="dunari-link" onClick={onDelete}>
          {DELETION_TEXTS.space.open}
        </button>
      )}
    </div>
  );
}

export function MembersModal({
  opened,
  onClose,
}: {
  opened: boolean;
  onClose(): void;
}) {
  const [ask, setAsk] = useState<Ask | null>(null);
  const [deleting, setDeleting] = useState(false);
  const close = () => {
    setAsk(null);
    setDeleting(false);
    onClose();
  };

  const step = deleting ? 'delete' : (ask?.kind ?? 'people');
  const titleOf = () => {
    if (deleting) return DELETION_TEXTS.space.title;
    if (ask) return ASKS[ask.kind].title;
    return (
      <span className="dunari-explained">
        {MEMBER_TEXTS.open}
        <Info about={MEMBER_TEXTS.open} text={MEMBER_TEXTS.lead} />
      </span>
    );
  };

  return (
    <Modal opened={opened} onClose={close} title={titleOf()} size="lg" centered>
      <div key={step} className="dunari-modal-step">
        {deleting && (
          <SpaceDeletion onBack={() => setDeleting(false)} onClose={close} />
        )}
        {ask && (
          <Confirmation ask={ask} onBack={() => setAsk(null)} onClose={close} />
        )}
        {!deleting && !ask && (
          <Overview
            onAsk={setAsk}
            onDelete={() => setDeleting(true)}
            onClose={close}
          />
        )}
      </div>
    </Modal>
  );
}
