/** @jest-environment jsdom */
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import type {
  ChangeFeed,
  ChangeOperation,
  ExpenseFields,
  ExpenseView,
  GoalView,
  PushChangesResult,
} from '@dunari/contracts/ledger';
import type { SpaceView } from '@dunari/contracts/spaces';
import { ApiError } from '../api/client';
import { forgetUser, keepUser } from '../auth/localAccount';
import { listSpaces, pullChanges, pushChanges } from '../api/spaces';
import {
  configureCore,
  type CoreConfig,
  coreConfig,
  createMemoryLocalStore,
} from '../runtime';
import {
  type LoadFailure,
  type SpaceActions,
  SpaceProvider,
  type SpacesValue,
  type SpaceValue,
  useSpace,
  useSpaceActions,
  useSpaces,
} from './SpaceContext';

jest.mock('../api/spaces', () => ({
  listSpaces: jest.fn(),
  pullChanges: jest.fn(),
  pushChanges: jest.fn(),
}));

const SPACE: SpaceView = {
  id: 'space-1',
  name: 'Casa',
  role: 'OWNER',
  members: [{ userId: 'paul', name: 'Paul', role: 'OWNER', active: true }],
};

const fields = (over: Partial<ExpenseFields> = {}): ExpenseFields => ({
  name: 'Aluguel',
  categoryId: 'home',
  spentById: null,
  startMonth: '2026-10',
  day: 5,
  kind: 'RECURRING',
  totalCents: 200000,
  installments: null,
  firstInstallment: null,
  paidWithId: null,
  afterClosing: false,
  endMonth: null,
  ...over,
});

const PAUL = {
  id: 'paul',
  name: 'Paul',
  email: 'paul@dunari.test',
  emailVerified: true,
};

const SALARY = {
  name: 'Salário',
  month: '2026-10',
  amountCents: 500000,
  memberId: null,
} as const;

const RENT: ExpenseView = { ...fields(), id: 'rent', deleted: false };

const GOAL: GoalView = {
  id: 'goal',
  name: 'Reserva',
  fixedCents: 50000,
  percentBps: 0,
  startMonth: '2026-10',
  endMonth: null,
  deleted: false,
};

const feed = (over: Partial<ChangeFeed> = {}): ChangeFeed => ({
  cursor: 1,
  categories: [],
  expenses: [],
  incomes: [],
  goals: [],
  contributions: [],
  paymentMethods: [],
  budgets: [],
  objectives: [],
  deposits: [],
  openingBalances: [],
  ...over,
});

const applied = async (
  _spaceId: string,
  operations: ChangeOperation[],
): Promise<PushChangesResult> => ({
  results: operations.map(({ opId, id }) => ({ opId, id, status: 'applied' })),
});

const pushed = (): ChangeOperation[] =>
  jest.mocked(pushChanges).mock.calls.flatMap(([, operations]) => operations);

let seen: SpaceValue;
let actions: SpaceActions;
let actionRenders: number;

function Probe() {
  seen = useSpace();
  return <p>{`gastos: ${seen.expenses.length}`}</p>;
}

function ActionsProbe() {
  actions = useSpaceActions();
  actionRenders += 1;
  return null;
}

function mount() {
  return render(
    <SpaceProvider
      loading={<p>carregando</p>}
      failed={(retry: () => void, reason: LoadFailure) => (
        <button type="button" onClick={retry}>
          {`falhou: ${reason}`}
        </button>
      )}
    >
      <Probe />
      <ActionsProbe />
    </SpaceProvider>,
  );
}

const inDecember = () =>
  jest.useFakeTimers({ now: new Date(2026, 11, 15), advanceTimers: true });

async function ready() {
  const view = mount();
  await screen.findByText(/^gastos/);
  return view;
}

describe('SpaceProvider', () => {
  let base: CoreConfig;
  let listeners: Record<'foreground' | 'reconnect', Set<() => void>>;
  let notify: jest.Mock;

  beforeEach(() => {
    base = coreConfig();
    actionRenders = 0;
    notify = jest.fn();
    listeners = { foreground: new Set(), reconnect: new Set() };
    const port = (set: Set<() => void>) => (listener: () => void) => {
      set.add(listener);
      return () => set.delete(listener);
    };
    configureCore({
      ...base,
      notify,
      onForeground: port(listeners.foreground),
      onReconnect: port(listeners.reconnect),
    });
    jest.mocked(listSpaces).mockReset().mockResolvedValue([SPACE]);
    jest.mocked(pullChanges).mockReset().mockResolvedValue(feed());
    jest.mocked(pushChanges).mockReset().mockImplementation(applied);
  });

  afterEach(() => {
    configureCore(base);
    jest.useRealTimers();
  });

  it('shows the loading node, then the space with its data', async () => {
    jest.mocked(pullChanges).mockResolvedValue(feed({ expenses: [RENT] }));
    mount();

    expect(screen.getByText('carregando')).toBeTruthy();
    await screen.findByText('gastos: 1');
    expect(seen).toMatchObject({
      space: SPACE,
      loaded: true,
      status: 'idle',
      pending: 0,
    });
    expect(pullChanges).toHaveBeenCalledWith(SPACE.id, 0);
  });

  it.each([
    ['offline', new ApiError(0, 'offline')],
    ['failed', new ApiError(500, 'erro')],
    ['failed', new TypeError('boom')],
  ] as const)(
    'reports %s instead of an empty space when the first pull fails',
    async (reason, error) => {
      jest.mocked(pullChanges).mockRejectedValue(error);
      mount();

      await screen.findByText(`falhou: ${reason}`);
      expect(screen.queryByText(/^gastos/)).toBeNull();
    },
  );

  it.each([
    [
      'offline',
      () => jest.mocked(listSpaces).mockRejectedValue(new ApiError(0, 'x')),
    ],
    [
      'failed',
      () => jest.mocked(listSpaces).mockRejectedValue(new ApiError(500, 'x')),
    ],
    ['failed', () => jest.mocked(listSpaces).mockResolvedValue([])],
  ] as const)(
    'reports %s when no space can be opened',
    async (reason, arrange) => {
      arrange();
      mount();

      await screen.findByText(`falhou: ${reason}`);
      expect(pullChanges).not.toHaveBeenCalled();
    },
  );

  describe('with a device to save on', () => {
    const offline = new ApiError(0, 'offline');
    const never = new Promise<never>(() => undefined);

    beforeEach(async () => {
      configureCore({ ...coreConfig(), localStore: createMemoryLocalStore() });
      await keepUser(PAUL);
    });

    afterEach(() => forgetUser());

    async function leaveOneQueued() {
      const view = await ready();
      jest.mocked(pushChanges).mockRejectedValue(offline);
      act(() => actions.saveIncome('salary', { ...SALARY }));
      await waitFor(() => expect(seen.status).toBe('offline'));
      view.unmount();
    }

    async function leaveRentSaved() {
      jest.mocked(pullChanges).mockResolvedValue(feed({ expenses: [RENT] }));
      (await ready()).unmount();
    }

    it('opens with the queue the last session left', async () => {
      await leaveOneQueued();
      mount();

      await screen.findByText(/^gastos/);
      expect(seen.pending).toBe(1);
      expect(seen.incomes.map((income) => income.id)).toEqual(['salary']);
      await waitFor(() => expect(seen.status).toBe('offline'));
    });

    it('opens from the device without waiting for the server', async () => {
      await leaveRentSaved();
      jest.mocked(listSpaces).mockReturnValue(never);
      mount();

      await screen.findByText('gastos: 1');
      expect(seen.space).toEqual(SPACE);
    });

    it('says it is offline once the server cannot be reached', async () => {
      await leaveRentSaved();
      jest.mocked(listSpaces).mockRejectedValue(offline);
      jest.mocked(pullChanges).mockRejectedValue(offline);
      mount();

      await screen.findByText('gastos: 1');
      await waitFor(() => expect(seen.status).toBe('offline'));
    });

    it('keeps what the device has when the server fails', async () => {
      await leaveRentSaved();
      jest.mocked(listSpaces).mockRejectedValue(new ApiError(500, 'x'));
      mount();

      await screen.findByText('gastos: 1');
      await waitFor(() => expect(listSpaces).toHaveBeenCalledTimes(2));
      expect(screen.queryByText(/^falhou/)).toBeNull();
    });

    it('catches up with the server after opening from the device', async () => {
      await leaveRentSaved();
      const renamed = { ...SPACE, name: 'Casa nova' };
      jest.mocked(listSpaces).mockResolvedValue([renamed]);
      jest.mocked(pullChanges).mockClear();
      mount();

      await waitFor(() => expect(seen.space).toEqual(renamed));
      await waitFor(() => expect(pullChanges).toHaveBeenCalled());
      expect(jest.mocked(pullChanges).mock.calls[0][1]).toBeGreaterThan(0);
    });

    it('moves to another space and erases the one it left', async () => {
      await leaveOneQueued();
      const other = { ...SPACE, id: 'space-2', name: 'Outro' };
      jest.mocked(listSpaces).mockResolvedValue([other]);
      jest.mocked(pushChanges).mockClear().mockImplementation(applied);
      jest.mocked(pullChanges).mockResolvedValue(feed());
      mount();

      await waitFor(() => expect(seen.space).toEqual(other));
      expect(seen).toMatchObject({ pending: 0, incomes: [] });
      expect(pushed()).toEqual([]);

      jest.mocked(listSpaces).mockResolvedValue([SPACE]);
      jest.mocked(pullChanges).mockRejectedValue(offline);
      cleanup();
      mount();
      await screen.findByText('falhou: offline');
    });

    it('starts clean for another account', async () => {
      await leaveOneQueued();
      await keepUser({ ...PAUL, id: 'chani' });
      jest.mocked(pushChanges).mockClear().mockImplementation(applied);
      mount();

      await screen.findByText(/^gastos/);
      expect(seen).toMatchObject({ pending: 0, incomes: [] });
      expect(pushed().filter(({ id }) => id === 'salary')).toEqual([]);
    });
  });

  it('loads again when asked to retry', async () => {
    jest.mocked(pullChanges).mockRejectedValueOnce(new ApiError(0, 'offline'));
    mount();
    const retry = await screen.findByText('falhou: offline');

    act(() => retry.click());
    expect(screen.getByText('carregando')).toBeTruthy();
    await screen.findByText('gastos: 0');
    expect(listSpaces).toHaveBeenCalledTimes(2);
  });

  it('keeps the actions stable while the snapshot changes', async () => {
    await ready();
    const before = { ...actions };
    const rendersBefore = actionRenders;
    const fromSpace = seen.saveExpense;

    act(() => seen.saveExpense(null, fields(), '2026-12'));
    expect(seen.pending).toBe(1);
    await waitFor(() => expect(seen.pending).toBe(0));

    expect(actions).toEqual(before);
    expect(seen.saveExpense).toBe(fromSpace);
    expect(seen.saveExpense).toBe(actions.saveExpense);
    expect(actionRenders).toBe(rendersBefore);
  });

  it('saves a new expense under a new id', async () => {
    await ready();
    act(() => seen.saveExpense(null, fields(), '2026-12'));
    await waitFor(() => expect(pushChanges).toHaveBeenCalled());

    const [operation] = pushed();
    expect(operation).toMatchObject({ type: 'expense.put', data: fields() });
    expect(operation.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(operation.opId).not.toBe(operation.id);
  });

  it('ends a recurring expense and starts another from the month on screen', async () => {
    jest.mocked(pullChanges).mockResolvedValue(feed({ expenses: [RENT] }));
    await ready();

    act(() =>
      seen.saveExpense(RENT, fields({ totalCents: 250000 }), '2027-01'),
    );
    await waitFor(() => expect(pushChanges).toHaveBeenCalledTimes(1));

    const [closed, opened] = pushed();
    expect(closed).toMatchObject({
      id: 'rent',
      data: { totalCents: 200000, endMonth: '2026-12' },
    });
    expect(opened).toMatchObject({
      data: { totalCents: 250000, startMonth: '2027-01', endMonth: null },
    });
    expect(opened.id).not.toBe('rent');
    expect(new Set([closed.opId, opened.opId]).size).toBe(2);
  });

  it('moves what was set aside along when a goal changes its value', async () => {
    inDecember();
    const { id: _id, deleted: _deleted, ...kept } = GOAL;
    jest.mocked(pullChanges).mockResolvedValue(feed({ goals: [GOAL] }));
    await ready();

    act(() => {
      seen.setGoalDone('goal', '2026-12', 20000);
      seen.setGoalDone('goal', '2026-12', 30000);
      seen.saveGoal(GOAL, { ...kept, fixedCents: 60000 }, '2026-12');
    });
    await waitFor(() => expect(seen.pending).toBe(0));

    const [first, second, closed, opened, moved] = pushed();
    expect(second).toMatchObject({
      id: first.id,
      data: { amountCents: 30000 },
    });
    expect(closed).toMatchObject({ id: 'goal', data: { endMonth: '2026-11' } });
    expect(moved).toMatchObject({
      type: 'contribution.put',
      id: first.id,
      data: { goalId: opened.id, month: '2026-12', amountCents: 30000 },
    });
    expect(pushed()).toHaveLength(5);
  });

  it('takes back what was set aside when a goal ends', async () => {
    inDecember();
    jest.mocked(pullChanges).mockResolvedValue(feed({ goals: [GOAL] }));
    await ready();

    act(() => {
      seen.setGoalDone('goal', '2026-12', 20000);
      seen.endGoal(GOAL, '2026-12');
    });
    await waitFor(() => expect(seen.pending).toBe(0));

    expect(pushed().map((operation) => operation.type)).toEqual([
      'contribution.put',
      'contribution.delete',
      'goal.put',
    ]);
  });

  it('sets a limit from the month on screen and takes it away', async () => {
    inDecember();
    const budget = {
      id: 'budget',
      categoryId: 'food',
      fixedCents: 80000,
      percentBps: 0,
      startMonth: '2026-10',
      endMonth: null,
      deleted: false,
    };
    jest.mocked(pullChanges).mockResolvedValue(feed({ budgets: [budget] }));
    await ready();

    act(() => {
      seen.setBudget(
        {
          categoryId: 'food',
          fixedCents: 50000,
          percentBps: 0,
          endMonth: '2026-12',
        },
        '2026-12',
      );
    });
    await waitFor(() => expect(seen.pending).toBe(0));
    const [closed, opened] = pushed();
    expect(closed).toMatchObject({
      type: 'budget.put',
      id: 'budget',
      data: { endMonth: '2026-11' },
    });
    expect(opened).toMatchObject({
      data: { fixedCents: 50000, startMonth: '2026-12', endMonth: '2026-12' },
    });

    act(() => seen.clearBudget(budget, '2026-10'));
    await waitFor(() => expect(seen.pending).toBe(0));
    expect(pushed().at(-1)).toMatchObject({ type: 'budget.put', id: 'budget' });
  });

  it('creates a category with a new id and edits one under its own', async () => {
    await ready();
    const pet = { name: 'Pet', color: 'sage', icon: 'dots', archived: false };
    const known = { ...pet, id: 'pet', position: 3, deleted: false };

    act(() => {
      seen.saveCategory(null, pet);
      seen.saveCategory(known, { ...pet, archived: true });
    });
    await waitFor(() => expect(seen.pending).toBe(0));

    const [created, archived] = pushed();
    expect(created).toMatchObject({ type: 'category.put', data: pet });
    expect(created.id).not.toBe('pet');
    expect(archived).toMatchObject({
      type: 'category.put',
      id: 'pet',
      data: { archived: true },
    });
  });

  it('creates a payment method with a new id and edits one under its own', async () => {
    await ready();
    const card = {
      name: 'Nubank',
      color: 'plum',
      ownerId: 'paul',
      closingDay: 20,
      archived: false,
    };
    const known = { ...card, id: 'card', position: 4, deleted: false };

    act(() => {
      seen.savePaymentMethod(null, card);
      seen.savePaymentMethod(known, { ...card, archived: true });
    });
    await waitFor(() => expect(seen.pending).toBe(0));

    const [created, archived] = pushed();
    expect(created).toMatchObject({ type: 'paymentMethod.put', data: card });
    expect(created.id).not.toBe('card');
    expect(archived).toMatchObject({
      type: 'paymentMethod.put',
      id: 'card',
      data: { archived: true },
    });
  });

  it('writes objectives, deposits and the opening balance through the queue', async () => {
    await ready();
    const trip = { name: 'Viagem', targetCents: 1000000, featured: true };

    act(() => {
      seen.saveObjective(null, trip);
      seen.saveObjective('trip', trip);
      seen.addDeposit({
        objectiveId: 'trip',
        month: '2026-12',
        amountCents: 5000,
      });
      seen.removeDeposit('d1');
      seen.removeObjective('trip');
      seen.saveOpening({ month: '2026-01', amountCents: -100 });
    });
    await waitFor(() => expect(seen.pending).toBe(0));

    expect(pushed().map(({ type, id }) => [type, id])).toEqual([
      ['objective.put', expect.not.stringMatching(/^trip$/)],
      ['objective.put', 'trip'],
      ['deposit.put', expect.any(String)],
      ['deposit.delete', 'd1'],
      ['objective.delete', 'trip'],
      ['opening.put', expect.any(String)],
    ]);
  });

  it('writes incomes and removals through the queue', async () => {
    await ready();
    const salary = {
      name: 'Salário',
      month: '2026-12',
      amountCents: 650000,
      memberId: null,
    };

    act(() => {
      seen.saveIncome(null, salary);
      seen.saveIncome('income-1', salary);
      seen.removeIncome('income-1');
      seen.removeExpense('rent');
    });
    await waitFor(() => expect(seen.pending).toBe(0));

    expect(pushed().map((operation) => operation.type)).toEqual([
      'income.put',
      'income.put',
      'income.delete',
      'expense.delete',
    ]);
    expect(pushed()[1].id).toBe('income-1');
  });

  it('pulls on foreground, on reconnect and on demand', async () => {
    const { unmount } = await ready();
    expect(pullChanges).toHaveBeenCalledTimes(1);

    for (const fire of [
      () => listeners.foreground.forEach((listener) => listener()),
      () => listeners.reconnect.forEach((listener) => listener()),
      () => seen.sync(),
    ]) {
      const calls = jest.mocked(pullChanges).mock.calls.length;
      act(fire);
      await waitFor(() => expect(pullChanges).toHaveBeenCalledTimes(calls + 1));
      await waitFor(() => expect(seen.status).toBe('idle'));
    }

    unmount();
    expect(listeners.foreground.size).toBe(0);
    expect(listeners.reconnect.size).toBe(0);
  });

  it('shows a later failure in the status and keeps the data', async () => {
    jest.mocked(pullChanges).mockResolvedValueOnce(feed({ expenses: [RENT] }));
    await ready();

    jest.mocked(pushChanges).mockRejectedValue(new ApiError(0, 'offline'));
    act(() => seen.saveExpense(null, fields(), '2026-12'));
    await waitFor(() => expect(seen.status).toBe('offline'));

    expect(seen).toMatchObject({ loaded: true, pending: 1 });
    expect(seen.expenses).toHaveLength(2);
    expect(screen.getByText('gastos: 2')).toBeTruthy();
  });

  it('tells the person why a change was refused', async () => {
    await ready();
    jest.mocked(pushChanges).mockImplementation(async (_id, operations) => ({
      results: operations.map(({ opId, id }) => ({
        opId,
        id,
        status: 'rejected',
        reason: 'Categoria não encontrada.',
      })),
    }));

    act(() => seen.saveExpense(null, fields(), '2026-12'));
    await waitFor(() =>
      expect(notify).toHaveBeenCalledWith(
        'Mudança recusada',
        'Categoria não encontrada.',
      ),
    );
    expect(seen.expenses).toEqual([]);
  });

  it('refuses to be read outside the provider', () => {
    const silenced = jest.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<Probe />)).toThrow(/SpaceProvider/);
    expect(() => render(<ActionsProbe />)).toThrow(/SpaceProvider/);
    silenced.mockRestore();
  });
});

describe('SpaceProvider with several spaces', () => {
  const OTHER: SpaceView = { ...SPACE, id: 'space-2', name: 'Viagem' };
  let spaces: SpacesValue;
  let space: SpaceValue;

  function SpacesProbe() {
    spaces = useSpaces();
    space = useSpace();
    return <p>{`aberto: ${spaces.current.name}`}</p>;
  }

  const settle = () =>
    act(() => new Promise<void>((resolve) => setTimeout(resolve, 50)));

  const mountSpaces = () =>
    render(
      <SpaceProvider loading={<p>carregando</p>} failed={() => <p>falhou</p>}>
        <SpacesProbe />
      </SpaceProvider>,
    );

  beforeEach(() => {
    jest.mocked(listSpaces).mockReset().mockResolvedValue([SPACE, OTHER]);
    jest.mocked(pullChanges).mockReset().mockResolvedValue(feed());
    jest.mocked(pushChanges).mockReset().mockImplementation(applied);
  });

  it('opens the first space, lists them all and switches to the one chosen', async () => {
    mountSpaces();
    await screen.findByText('aberto: Casa');
    expect(spaces.spaces).toEqual([SPACE, OTHER]);

    act(() => spaces.switchSpace(OTHER.id));

    await screen.findByText('aberto: Viagem');
    expect(pullChanges).toHaveBeenLastCalledWith(OTHER.id, 0);
  });

  it('goes back to the list when the open space answers that it is gone', async () => {
    mountSpaces();
    await screen.findByText('aberto: Viagem');

    jest
      .mocked(pullChanges)
      .mockImplementation((spaceId) =>
        spaceId === OTHER.id
          ? Promise.reject(new ApiError(404, 'Espaço não encontrado.'))
          : Promise.resolve(feed()),
      );
    jest.mocked(listSpaces).mockResolvedValue([SPACE]);
    act(() => space.sync());

    await screen.findByText('aberto: Casa');
  });

  it('stops at the failure when a space still listed answers that it is gone', async () => {
    jest
      .mocked(pullChanges)
      .mockRejectedValue(new ApiError(404, 'Espaço não encontrado.'));
    mountSpaces();

    await screen.findByText('falhou');
    await settle();
    expect(listSpaces).toHaveBeenCalledTimes(2);
    expect(pullChanges).toHaveBeenCalledTimes(1);
  });

  describe('refreshing the list', () => {
    const queueOne = async () => {
      mountSpaces();
      await screen.findByText('aberto: Casa');
      jest.mocked(pushChanges).mockRejectedValue(new ApiError(500, 'erro'));
      act(() => space.saveIncome(null, SALARY));
      await waitFor(() => expect(space.status).toBe('failed'));
      expect(space.pending).toBe(1);
    };

    it('shows the new members and keeps what was not sent', async () => {
      await queueOne();
      const members: SpaceView['members'] = [
        ...SPACE.members,
        { userId: 'chani', name: 'Chani', role: 'MEMBER', active: true },
      ];
      jest.mocked(listSpaces).mockResolvedValue([{ ...SPACE, members }]);
      await act(() => spaces.refreshSpaces());

      expect(spaces.current.members).toEqual(members);
      expect(space.pending).toBe(1);
    });

    it('stays on the space when the list does not load', async () => {
      await queueOne();
      jest.mocked(listSpaces).mockRejectedValue(new ApiError(0, 'offline'));
      await act(() => spaces.refreshSpaces());

      expect(screen.getByText('aberto: Casa')).toBeTruthy();
      expect(space.pending).toBe(1);
    });

    it('opens another space when the open one left the list', async () => {
      mountSpaces();
      await screen.findByText('aberto: Casa');
      jest.mocked(listSpaces).mockResolvedValue([OTHER]);
      await act(() => spaces.refreshSpaces());

      await screen.findByText('aberto: Viagem');
    });
  });
});
