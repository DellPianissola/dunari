import { useCallback, useEffect, useRef, useState } from 'react';
import {
  askAssistant,
  assistantStatus,
  type AssistantStatus,
  consentToAssistant,
} from '../api/assistant';
import { errorMessage } from '../api/client';
import {
  type ChatMessage,
  runAssistantTurn,
  ASSISTANT_TEXTS,
  textOf,
} from '../lib/assistantChat';
import {
  buildProposal,
  type Proposal,
  type ProposalState,
} from '../lib/assistantProposal';
import { undoDrafts } from '../lib/assistantUndo';
import type { Draft } from '@dunari/contracts/ledger';
import {
  type AssistantContext,
  AssistantToolError,
  isReadTool,
  readTool,
  withMemberNames,
} from '../lib/assistantTools';
import { coreConfig, onWake } from '../runtime';
import { useSpace } from './SpaceContext';

export type { ProposalState };

export type ChatItem =
  | { kind: 'user' | 'assistant'; id: number; text: string }
  | {
      kind: 'proposal';
      id: number;
      proposal: Proposal;
      input: unknown;
      state: ProposalState;
      undo: Draft[];
    };

type NewItem = ChatItem extends infer Item
  ? Item extends unknown
    ? Omit<Item, 'id'>
    : never
  : never;

export function hasApplied(items: ChatItem[]): boolean {
  return items.some(
    (item) => item.kind === 'proposal' && item.state === 'applied',
  );
}

export interface Assistant {
  status: AssistantStatus | null;
  items: ChatItem[];
  streaming: string;
  busy: boolean;
  error: string | null;
  consent(): Promise<AssistantStatus>;
  refresh(): void;
  send(text: string): void;
  stop(): void;
  reset(): void;
  confirm(id: number): void;
  decline(id: number): void;
  undo(id: number): void;
}

export function useAssistant(enabled = true): Assistant {
  const space = useSpace();
  const live = useRef(space);
  live.current = space;
  const spaceId = space.space.id;
  const [status, setStatus] = useState<AssistantStatus | null>(null);
  const [items, setItems] = useState<ChatItem[]>([]);
  const [streaming, setStreaming] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const messages = useRef<ChatMessage[]>([]);
  const running = useRef<AbortController | null>(null);
  const nextId = useRef(0);

  const [asked, setAsked] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    let current = true;
    assistantStatus(spaceId)
      .then((loaded) => current && setStatus(loaded))
      .catch(() => undefined);
    return () => {
      current = false;
    };
  }, [enabled, spaceId, asked]);

  useEffect(() => {
    if (!enabled) return;
    return onWake(() => setAsked((count) => count + 1));
  }, [enabled]);

  const add = useCallback((item: NewItem) => {
    nextId.current += 1;
    const id = nextId.current;
    setItems((shown) => [...shown, { ...item, id } as ChatItem]);
  }, []);

  const context = useCallback((): AssistantContext => {
    const { space: current, ...data } = live.current;
    return { data, members: current.members, today: new Date() };
  }, []);

  const build = useCallback(
    (input: unknown) =>
      buildProposal(input, { ...context(), newId: coreConfig().randomUuid }),
    [context],
  );

  const send = useCallback(
    (typed: string) => {
      const text = typed.trim();
      if (!text || running.current) return;
      const abort = new AbortController();
      running.current = abort;
      setBusy(true);
      setError(null);
      add({ kind: 'user', text });
      const started = [...messages.current, { role: 'user', content: text }];
      messages.current = started as ChatMessage[];
      let spoken = '';
      const flush = () => {
        const { members } = live.current.space;
        if (spoken.trim()) {
          add({ kind: 'assistant', text: withMemberNames(spoken, members) });
        }
        spoken = '';
        setStreaming('');
      };
      runAssistantTurn({
        messages: messages.current,
        ask: async (sent) => {
          const turn = await askAssistant(
            spaceId,
            sent,
            (delta) => {
              spoken += delta;
              setStreaming(withMemberNames(spoken, live.current.space.members));
            },
            abort.signal,
          );
          spoken = textOf(turn.content);
          flush();
          return turn;
        },
        read: (name, input) => {
          try {
            if (!isReadTool(name)) throw new AssistantToolError(name);
            return { result: readTool(name, input, context()) };
          } catch (failure) {
            if (!(failure instanceof AssistantToolError)) throw failure;
            return { result: failure.message, failed: true };
          }
        },
        propose: (input) => {
          const built = build(input);
          if ('problems' in built) {
            return { result: built.problems.join('\n'), failed: true };
          }
          add({
            kind: 'proposal',
            proposal: built.proposal,
            input,
            state: 'pending',
            undo: [],
          });
          return { result: ASSISTANT_TEXTS.proposalShown };
        },
        onMessages: (next) => {
          messages.current = next;
        },
      })
        .then((notice) => setError(notice))
        .catch((failure: unknown) => {
          flush();
          if (!abort.signal.aborted) setError(errorMessage(failure));
        })
        .finally(() => {
          running.current = null;
          setBusy(false);
          assistantStatus(spaceId)
            .then(setStatus)
            .catch(() => undefined);
        });
    },
    [add, build, spaceId],
  );

  const settle = (id: number, state: ProposalState, undo: Draft[] = []) =>
    setItems((shown) =>
      shown.map((item) =>
        item.id === id && item.kind === 'proposal'
          ? { ...item, state, undo }
          : item,
      ),
    );

  const proposalAt = (id: number) =>
    items.find(
      (item): item is Extract<ChatItem, { kind: 'proposal' }> =>
        item.id === id && item.kind === 'proposal',
    );

  return {
    status,
    items,
    streaming,
    busy,
    error,
    consent: async () => {
      await consentToAssistant(spaceId);
      const next = await assistantStatus(spaceId);
      setStatus(next);
      return next;
    },
    refresh: () => setAsked((count) => count + 1),
    send,
    stop: () => running.current?.abort(),
    reset: () => {
      running.current?.abort();
      messages.current = [];
      setItems([]);
      setError(null);
    },
    confirm: (id) => {
      const item = proposalAt(id);
      if (item?.state !== 'pending') return;
      const fresh = build(item.input);
      const same =
        'proposal' in fresh &&
        JSON.stringify(fresh.proposal.lines) ===
          JSON.stringify(item.proposal.lines);
      if (!same) return settle(id, 'stale');
      const { drafts } = fresh.proposal;
      const { space: _space, ...before } = live.current;
      const undo = undoDrafts(drafts, before, coreConfig().randomUuid);
      live.current.applyChanges(drafts);
      settle(id, 'applied', undo);
    },
    decline: (id) => {
      if (proposalAt(id)?.state === 'pending') settle(id, 'declined');
    },
    undo: (id) => {
      const item = proposalAt(id);
      if (item?.state !== 'applied') return;
      live.current.applyChanges(item.undo);
      settle(id, 'undone');
    },
  };
}
