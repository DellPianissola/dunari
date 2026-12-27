import { useState } from 'react';
import { Button, Modal } from '@mantine/core';
import type { SpaceMemberView } from '@dunari/contracts/spaces';
import {
  deleteSpace,
  endMembership,
  transferOwnership,
} from '@dunari/core/api/spaces';
import { useRequest } from '@dunari/core/api/useRequest';
import { useAuth } from '@dunari/core/auth/AuthContext';
import { ACCOUNT_TEXTS } from '@dunari/core/lib/account';
import { DELETION_TEXTS } from '@dunari/core/lib/deletion';
import {
  isOwner,
  leaveRefusal,
  MEMBER_TEXTS,
  memberRows,
  unsentHold,
} from '@dunari/core/lib/members';
import { useSpace, useSpaces } from '@dunari/core/sync/SpaceContext';
import { DeletionForm } from './DeletionForm';
import { Info } from './Info';
import { Invites } from './Invites';
import { JoinSpace } from './JoinSpace';
import { ModalSteps } from './ModalSteps';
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
  invite,
  onAsk,
  onDelete,
  onClose,
}: {
  invite?: string | null;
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
      <JoinSpace
        key={invite}
        blocked={blocked}
        invite={invite}
        onClose={onClose}
      />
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
  invite,
  onClose,
}: {
  opened: boolean;
  invite?: string | null;
  onClose(): void;
}) {
  const [ask, setAsk] = useState<Ask | null>(null);
  const [deleting, setDeleting] = useState(false);
  const reset = () => {
    setAsk(null);
    setDeleting(false);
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
    <Modal
      opened={opened}
      onClose={onClose}
      onExitTransitionEnd={reset}
      title={titleOf()}
      size="lg"
      centered
    >
      <ModalSteps step={step} depth={step === 'people' ? 0 : 1}>
        {deleting && (
          <SpaceDeletion onBack={() => setDeleting(false)} onClose={onClose} />
        )}
        {ask && (
          <Confirmation
            ask={ask}
            onBack={() => setAsk(null)}
            onClose={onClose}
          />
        )}
        {!deleting && !ask && (
          <Overview
            invite={invite}
            onAsk={setAsk}
            onDelete={() => setDeleting(true)}
            onClose={onClose}
          />
        )}
      </ModalSteps>
    </Modal>
  );
}
