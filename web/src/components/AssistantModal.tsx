import { type FormEvent, useEffect, useRef, useState } from 'react';
import { ActionIcon, Button, Modal, Textarea } from '@mantine/core';
import {
  IconArrowUp,
  IconPlayerStopFilled,
  IconRefresh,
} from '@tabler/icons-react';
import { useRequest } from '@dunari/core/api/useRequest';
import { useAuth } from '@dunari/core/auth/AuthContext';
import { ACCOUNT_TEXTS } from '@dunari/core/lib/account';
import { ASSISTANT_TEXTS } from '@dunari/core/lib/assistantChat';
import { ASSISTANT_LIMITS } from '@dunari/core/lib/assistantTools';
import { richText, type TextBlock } from '@dunari/core/lib/assistantText';
import {
  PROPOSAL_TEXTS,
  type Proposal,
} from '@dunari/core/lib/assistantProposal';
import type {
  Assistant,
  ChatItem,
  ProposalState,
} from '@dunari/core/sync/useAssistant';
import { ICON_SIZE } from '../theme';
import { ModalSteps } from './ModalSteps';
import { Problem } from './Problem';
import { Traveler } from './Traveler';

const SETTLED: Record<Exclude<ProposalState, 'pending'>, string> = {
  applied: PROPOSAL_TEXTS.applied,
  declined: PROPOSAL_TEXTS.declined,
  undone: PROPOSAL_TEXTS.undone,
  stale: PROPOSAL_TEXTS.stale,
};

function ProposalCard({
  id,
  proposal,
  state,
  assistant,
}: {
  id: number;
  proposal: Proposal;
  state: ProposalState;
  assistant: Assistant;
}) {
  return (
    <section
      className="dunari-proposal"
      data-state={state}
      aria-label={proposal.summary}
    >
      <p className="dunari-eyebrow">{proposal.summary}</p>
      <ul className="dunari-proposal-lines">
        {proposal.lines.map((line, index) => (
          <li key={index}>
            <span className="dunari-proposal-kind" data-action={line.action}>
              {PROPOSAL_TEXTS[line.action]} · {PROPOSAL_TEXTS[line.type]}
            </span>
            <strong>{line.title}</strong>
            <span>{line.detail}</span>
          </li>
        ))}
      </ul>
      {state === 'pending' &&
        proposal.lines.some((line) => line.action === 'delete') && (
          <p className="dunari-proposal-warning">
            {PROPOSAL_TEXTS.deleteWarning}
          </p>
        )}
      <div className="dunari-modal-footer">
        {state === 'pending' ? (
          <>
            <Button variant="default" onClick={() => assistant.decline(id)}>
              {PROPOSAL_TEXTS.decline}
            </Button>
            <Button onClick={() => assistant.confirm(id)}>
              {PROPOSAL_TEXTS.confirm}
            </Button>
          </>
        ) : (
          <>
            <span className="dunari-proposal-state" role="status">
              {SETTLED[state]}
            </span>
            {state === 'applied' && (
              <Button variant="default" onClick={() => assistant.undo(id)}>
                {PROPOSAL_TEXTS.undo}
              </Button>
            )}
          </>
        )}
      </div>
    </section>
  );
}

const STEP_DEPTH = { consent: 0, waiting: 1, chat: 1, restart: 2 } as const;
const HERO_SIZE = 120;
const TITLE_SIZE = 40;

function Line({ block }: { block: TextBlock }) {
  return (
    <>
      {block.spans.map((span, index) =>
        span.mark ? (
          <strong key={index} data-mark={span.mark}>
            {span.text}
          </strong>
        ) : (
          span.text
        ),
      )}
    </>
  );
}

function Reply({ text }: { text: string }) {
  return (
    <li className="dunari-chat-bubble" data-from="assistant">
      {richText(text).map((block, index) => (
        <p
          key={index}
          className={block.kind === 'item' ? 'dunari-chat-point' : undefined}
        >
          <Line block={block} />
        </p>
      ))}
    </li>
  );
}

function Hello({ onPick }: { onPick(text: string): void }) {
  const { user } = useAuth();
  return (
    <li className="dunari-chat-hello">
      <Traveler size={HERO_SIZE} />
      <p className="dunari-chat-speech">
        {ASSISTANT_TEXTS.greeting(user?.name ?? '')}
      </p>
      <div className="dunari-chat-ideas">
        {ASSISTANT_TEXTS.suggestions.map((idea) => (
          <button key={idea} type="button" onClick={() => onPick(idea)}>
            {idea}
          </button>
        ))}
      </div>
    </li>
  );
}

function Item({ item, assistant }: { item: ChatItem; assistant: Assistant }) {
  if (item.kind === 'proposal') {
    return (
      <li>
        <ProposalCard
          id={item.id}
          proposal={item.proposal}
          state={item.state}
          assistant={assistant}
        />
      </li>
    );
  }
  if (item.kind === 'assistant') return <Reply text={item.text} />;
  return (
    <li className="dunari-chat-bubble" data-from="user">
      {item.text}
    </li>
  );
}

function Consent({
  assistant,
  onClose,
}: {
  assistant: Assistant;
  onClose(): void;
}) {
  const request = useRequest();
  return (
    <div className="dunari-chat-consent">
      <h3>
        {assistant.status?.requested
          ? ASSISTANT_TEXTS.requestedTitle
          : ASSISTANT_TEXTS.consentTitle}
      </h3>
      <p>{ASSISTANT_TEXTS.consentBody}</p>
      <Problem text={request.error} />
      <div className="dunari-modal-footer">
        <Button variant="default" onClick={onClose}>
          {ACCOUNT_TEXTS.cancel}
        </Button>
        <Button
          loading={request.busy}
          onClick={() =>
            void request.run(async () => {
              const { allowed } = await assistant.consent();
              if (!allowed) onClose();
            })
          }
        >
          {ASSISTANT_TEXTS.consentAccept}
        </Button>
      </div>
    </div>
  );
}

function Waiting({ count, onClose }: { count: number; onClose(): void }) {
  return (
    <div className="dunari-chat-consent">
      <h3>{ASSISTANT_TEXTS.waitingTitle}</h3>
      <p>{ASSISTANT_TEXTS.waiting(count)}</p>
      <div className="dunari-modal-footer">
        <Button onClick={onClose}>{ASSISTANT_TEXTS.close}</Button>
      </div>
    </div>
  );
}

function Restart({ onBack, onConfirm }: { onBack(): void; onConfirm(): void }) {
  return (
    <div className="dunari-chat-consent">
      <h3>{PROPOSAL_TEXTS.resetTitle}</h3>
      <p>{PROPOSAL_TEXTS.resetWarning}</p>
      <div className="dunari-modal-footer">
        <Button variant="default" onClick={onBack}>
          {ASSISTANT_TEXTS.back}
        </Button>
        <Button onClick={onConfirm}>{ASSISTANT_TEXTS.newChat}</Button>
      </div>
    </div>
  );
}

function Chat({ assistant }: { assistant: Assistant }) {
  const [text, setText] = useState('');
  const end = useRef<HTMLLIElement>(null);
  const { items, streaming, busy, error } = assistant;

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' });
  }, [items, streaming]);

  function submit(event?: FormEvent) {
    event?.preventDefault();
    if (busy || !text.trim()) return;
    assistant.send(text);
    setText('');
  }

  return (
    <div className="dunari-chat">
      <ul className="dunari-chat-items" aria-live="polite">
        {items.length === 0 && !busy && <Hello onPick={assistant.send} />}
        {items.map((item) => (
          <Item key={item.id} item={item} assistant={assistant} />
        ))}
        {streaming && <Reply text={streaming} />}
        {busy && !streaming && (
          <li
            className="dunari-chat-thinking"
            role="status"
            aria-label={ASSISTANT_TEXTS.thinking}
          >
            <span />
            <span />
            <span />
          </li>
        )}
        <li ref={end} aria-hidden />
      </ul>
      <Problem text={error} />
      <form className="dunari-chat-form" onSubmit={submit}>
        <Textarea
          aria-label={ASSISTANT_TEXTS.placeholder}
          placeholder={ASSISTANT_TEXTS.placeholder}
          autosize
          minRows={1}
          maxRows={5}
          maxLength={ASSISTANT_LIMITS.maxUserChars}
          size="md"
          autoFocus
          value={text}
          onChange={(event) => setText(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault();
              submit();
            }
          }}
        />
        {busy ? (
          <ActionIcon
            size="input-md"
            variant="default"
            aria-label={ASSISTANT_TEXTS.stop}
            onClick={assistant.stop}
          >
            <IconPlayerStopFilled aria-hidden size={ICON_SIZE.md} />
          </ActionIcon>
        ) : (
          <ActionIcon
            type="submit"
            size="input-md"
            aria-label={ASSISTANT_TEXTS.send}
            disabled={!text.trim()}
          >
            <IconArrowUp aria-hidden size={ICON_SIZE.md} />
          </ActionIcon>
        )}
      </form>
    </div>
  );
}

interface Props {
  opened: boolean;
  assistant: Assistant;
  onClose(): void;
}

export function AssistantModal({ opened, assistant, onClose }: Props) {
  const consented = assistant.status?.consented ?? false;
  const waiting = assistant.status?.waiting ?? 0;
  const [restarting, setRestarting] = useState(false);
  const step = !consented
    ? 'consent'
    : waiting > 0
      ? 'waiting'
      : restarting
        ? 'restart'
        : 'chat';
  const undoable = assistant.items.some(
    (item) => item.kind === 'proposal' && item.state === 'applied',
  );
  const restart = () => {
    setRestarting(false);
    assistant.reset();
  };
  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={
        <span className="dunari-chat-title">
          <Traveler size={TITLE_SIZE} still />
          {ASSISTANT_TEXTS.title}
          {step === 'chat' && assistant.items.length > 0 && (
            <ActionIcon
              variant="subtle"
              color="gray"
              aria-label={ASSISTANT_TEXTS.newChat}
              onClick={undoable ? () => setRestarting(true) : restart}
            >
              <IconRefresh aria-hidden size={ICON_SIZE.md} />
            </ActionIcon>
          )}
        </span>
      }
      size="lg"
      centered
    >
      <ModalSteps step={step} depth={STEP_DEPTH[step]}>
        {step === 'chat' && <Chat assistant={assistant} />}
        {step === 'restart' && (
          <Restart onBack={() => setRestarting(false)} onConfirm={restart} />
        )}
        {step === 'waiting' && <Waiting count={waiting} onClose={onClose} />}
        {step === 'consent' && (
          <Consent assistant={assistant} onClose={onClose} />
        )}
      </ModalSteps>
    </Modal>
  );
}
