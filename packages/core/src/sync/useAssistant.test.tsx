/** @jest-environment jsdom */
import { act, renderHook, waitFor } from '@testing-library/react';
import { budgetCategory, spent } from '../../testing/budgets';
import { askAssistant, assistantStatus } from '../api/assistant';
import { ApiError } from '../api/client';
import type { TurnOptions } from '../lib/assistantChat';
import { useAssistant } from './useAssistant';

jest.mock('../api/assistant', () => ({
  askAssistant: jest.fn(),
  assistantStatus: jest.fn(),
  consentToAssistant: jest.fn(),
}));
const wake = { listener: () => {} };
jest.mock('../runtime', () => ({
  coreConfig: () => ({ randomUuid: () => 'new-id' }),
  onWake: (listener: () => void) => {
    wake.listener = listener;
    return () => {};
  },
}));

const applyChanges = jest.fn();
const space = {
  current: {
    space: { id: 'space-1', members: [] },
    categories: [budgetCategory()],
    paymentMethods: [],
    expenses: [spent()],
    incomes: [],
    goals: [],
    contributions: [],
    budgets: [],
    objectives: [],
    deposits: [],
    openingBalances: [],
    applyChanges,
  },
};
jest.mock('./SpaceContext', () => ({ useSpace: () => space.current }));

const ask = askAssistant as jest.MockedFunction<typeof askAssistant>;
const status = assistantStatus as jest.MockedFunction<typeof assistantStatus>;
const STATUS = {
  allowed: true,
  consented: true,
  waiting: 0,
  requested: false,
  resetsOn: null,
};
const DELETE = {
  type: 'tool_use',
  id: 'call',
  name: 'propose_changes',
  input: { changes: [{ action: 'delete', type: 'expense', id: 'spent' }] },
};

type Asked = Parameters<TurnOptions['ask']>[0];

function answers(...turns: { content: unknown[]; stopReason: string }[]) {
  const sent: Asked[] = [];
  ask.mockImplementation((_, messages) => {
    sent.push(messages as Asked);
    const turn = turns.shift();
    return turn ? Promise.resolve(turn) : Promise.reject(new Error('empty'));
  });
  return sent;
}

async function proposing() {
  answers(
    { content: [DELETE], stopReason: 'tool_use' },
    { content: [{ type: 'text', text: 'Propus.' }], stopReason: 'end_turn' },
  );
  const hook = renderHook(() => useAssistant());
  act(() => hook.result.current.send('Apaga a feira'));
  await waitFor(() => expect(hook.result.current.busy).toBe(false));
  const card = hook.result.current.items.find(
    (item) => item.kind === 'proposal',
  );
  if (!card) throw new Error('no proposal');
  return { hook, id: card.id };
}

const stateOf = (hook: Awaited<ReturnType<typeof proposing>>['hook']) =>
  hook.result.current.items.flatMap((item) =>
    item.kind === 'proposal' ? [item.state] : [],
  );

describe('useAssistant', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    status.mockResolvedValue(STATUS);
    space.current = { ...space.current, expenses: [spent()] };
  });

  it('loads the status of the current space', async () => {
    const { result } = renderHook(() => useAssistant());
    await waitFor(() => expect(result.current.status).toEqual(STATUS));
    expect(status).toHaveBeenCalledWith('space-1');
  });

  it('reads the status again when the app comes back to the front', async () => {
    const { result } = renderHook(() => useAssistant());
    await waitFor(() => expect(result.current.status).toEqual(STATUS));

    status.mockResolvedValue({ ...STATUS, allowed: false });
    act(() => wake.listener());

    await waitFor(() => expect(result.current.status?.allowed).toBe(false));
  });

  it('shows the proposal and writes nothing before the person confirms', async () => {
    const { hook } = await proposing();

    expect(hook.result.current.items.map((item) => item.kind)).toEqual([
      'user',
      'proposal',
      'assistant',
    ]);
    expect(stateOf(hook)).toEqual(['pending']);
    expect(applyChanges).not.toHaveBeenCalled();
  });

  it('applies on confirm and brings the row back on undo', async () => {
    const { hook, id } = await proposing();

    act(() => hook.result.current.confirm(id));
    expect(applyChanges).toHaveBeenLastCalledWith([
      { type: 'expense.delete', id: 'spent' },
    ]);
    expect(stateOf(hook)).toEqual(['applied']);

    act(() => hook.result.current.undo(id));
    expect(applyChanges).toHaveBeenLastCalledWith([
      expect.objectContaining({ type: 'expense.put', id: 'new-id' }),
    ]);
    expect(stateOf(hook)).toEqual(['undone']);

    act(() => hook.result.current.undo(id));
    expect(applyChanges).toHaveBeenCalledTimes(2);
  });

  it('writes nothing when the person declines', async () => {
    const { hook, id } = await proposing();

    act(() => hook.result.current.decline(id));
    act(() => hook.result.current.confirm(id));

    expect(stateOf(hook)).toEqual(['declined']);
    expect(applyChanges).not.toHaveBeenCalled();
  });

  it('refuses to apply a proposal the data has moved away from', async () => {
    const { hook, id } = await proposing();
    space.current = { ...space.current, expenses: [] };
    hook.rerender();

    act(() => hook.result.current.confirm(id));

    expect(stateOf(hook)).toEqual(['stale']);
    expect(applyChanges).not.toHaveBeenCalled();
  });

  it('shows why an answer failed, and nothing when the person stopped it', async () => {
    ask.mockRejectedValueOnce(new ApiError(502, 'Falhou.'));
    const { result } = renderHook(() => useAssistant());
    act(() => result.current.send('Oi'));
    await waitFor(() => expect(result.current.error).toBe('Falhou.'));

    ask.mockImplementationOnce(
      (_space, _messages, _onText, signal) =>
        new Promise((_, reject) => {
          signal.addEventListener('abort', () =>
            reject(new ApiError(0, 'Sem conexão.')),
          );
        }),
    );
    act(() => result.current.send('De novo'));
    act(() => result.current.stop());
    await waitFor(() => expect(result.current.busy).toBe(false));
    expect(result.current.error).toBeNull();
  });

  it('forgets the conversation on reset', async () => {
    const { hook } = await proposing();
    const sent = answers({ content: [], stopReason: 'end_turn' });

    act(() => hook.result.current.reset());
    expect(hook.result.current.items).toEqual([]);

    act(() => hook.result.current.send('Outra'));
    await waitFor(() => expect(hook.result.current.busy).toBe(false));
    expect(sent[0]).toEqual([{ role: 'user', content: 'Outra' }]);
  });
});
