import type {
  CategoryView,
  ChangeFeed,
  ChangeOperation,
  ContributionView,
  DepositView,
  ExpenseFields,
  ExpenseView,
  GoalFields,
  GoalView,
  IncomeFields,
  IncomeView,
  ObjectiveView,
  OpeningBalanceView,
  OperationResult,
} from '@dunari/contracts/ledger';
import shared from '../../../../shared/objectives.json';
import { ApiError } from '../api/client';
import { LEDGER_LIMITS, OFFLINE_LIMITS } from '../lib/limits';
import {
  type QueuedOperation,
  type SavedBase,
  type SpacePersistence,
  SpaceStore,
  type SpaceTransport,
  withPending,
} from './spaceStore';

const fields = (over: Partial<ExpenseFields> = {}): ExpenseFields => ({
  name: 'Aluguel',
  categoryId: 'home',
  spentById: null,
  startMonth: '2026-12',
  day: 5,
  kind: 'ONE_OFF',
  totalCents: 217000,
  installments: null,
  firstInstallment: null,
  endMonth: null,
  ...over,
});

const salary = (over: Partial<IncomeFields> = {}): IncomeFields => ({
  name: 'Salário',
  month: '2026-12',
  amountCents: 650000,
  memberId: null,
  ...over,
});

const category = (over: Partial<CategoryView> = {}): CategoryView => ({
  id: 'home',
  name: 'Moradia',
  color: 'copper',
  icon: 'home',
  position: 0,
  archived: false,
  deleted: false,
  ...over,
});

type Sequenced<T> = T & { seq: number };

class FakeServer implements SpaceTransport {
  expenses = new Map<string, Sequenced<ExpenseView>>();
  incomes = new Map<string, Sequenced<IncomeView>>();
  categories = new Map<string, Sequenced<CategoryView>>();
  goals = new Map<string, Sequenced<GoalView>>();
  contributions = new Map<string, Sequenced<ContributionView>>();
  objectives = new Map<string, Sequenced<ObjectiveView>>();
  deposits = new Map<string, Sequenced<DepositView>>();
  openings = new Map<string, Sequenced<OpeningBalanceView>>();
  applied = new Set<string>();
  seq = 0;
  down = false;
  pullFailure: Error | null = null;
  pushFailure: Error | null = null;
  refuse: string | null = null;
  pushes: ChangeOperation[][] = [];

  setCategory(row: CategoryView): void {
    this.seq += 1;
    this.categories.set(row.id, { ...row, seq: this.seq });
  }

  async pull(since: number): Promise<ChangeFeed> {
    if (this.down) throw new ApiError(0, 'offline');
    if (this.pullFailure) throw this.pullFailure;
    const after = <T>(rows: Map<string, Sequenced<T>>): T[] =>
      [...rows.values()]
        .filter((row) => row.seq > since)
        .map(({ seq: _seq, ...row }) => row as unknown as T);
    return {
      cursor: this.seq,
      categories: after(this.categories),
      expenses: after(this.expenses),
      incomes: after(this.incomes),
      goals: after(this.goals),
      contributions: after(this.contributions),
      objectives: after(this.objectives),
      deposits: after(this.deposits),
      openingBalances: after(this.openings),
    };
  }

  async push(operations: ChangeOperation[]) {
    if (this.down) throw new ApiError(0, 'offline');
    if (this.pushFailure) throw this.pushFailure;
    this.pushes.push(operations);
    return { results: operations.map((operation) => this.apply(operation)) };
  }

  private apply(operation: ChangeOperation): OperationResult {
    const { opId, id } = operation;
    if (this.refuse) {
      return { opId, id, status: 'rejected', reason: this.refuse };
    }
    if (this.applied.has(opId)) return { opId, id, status: 'applied' };
    this.applied.add(opId);
    this.seq += 1;
    const { seq } = this;
    switch (operation.type) {
      case 'expense.put':
        this.expenses.set(id, { ...operation.data, id, deleted: false, seq });
        break;
      case 'income.put':
        this.incomes.set(id, { ...operation.data, id, deleted: false, seq });
        break;
      case 'expense.delete':
        this.bury(this.expenses, id);
        break;
      case 'income.delete':
        this.bury(this.incomes, id);
        break;
      case 'category.put':
        this.categories.set(id, {
          position: this.categories.size,
          ...operation.data,
          id,
          deleted: false,
          seq,
        });
        break;
      case 'goal.put':
        this.goals.set(id, { ...operation.data, id, deleted: false, seq });
        break;
      case 'goal.delete':
        this.bury(this.goals, id);
        break;
      case 'contribution.put':
        this.contributions.set(id, {
          ...operation.data,
          id,
          deleted: false,
          seq,
        });
        break;
      case 'contribution.delete':
        this.bury(this.contributions, id);
        break;
      case 'objective.put':
        if (operation.data.featured) {
          this.objectives.forEach((row, key) =>
            this.objectives.set(key, { ...row, featured: false, seq }),
          );
        }
        this.objectives.set(id, { ...operation.data, id, deleted: false, seq });
        break;
      case 'objective.delete':
        this.bury(this.objectives, id);
        this.deposits.forEach((row, key) => {
          if (row.objectiveId === id) this.bury(this.deposits, key);
        });
        break;
      case 'deposit.put':
        this.deposits.set(id, { ...operation.data, id, deleted: false, seq });
        break;
      case 'deposit.delete':
        this.bury(this.deposits, id);
        break;
      case 'opening.put':
        this.openings.forEach((_row, key) => this.bury(this.openings, key));
        this.openings.set(id, { ...operation.data, id, deleted: false, seq });
        break;
      case 'opening.delete':
        this.bury(this.openings, id);
        break;
    }
    return { opId, id, status: 'applied' };
  }

  private bury<T extends { deleted: boolean }>(
    rows: Map<string, Sequenced<T>>,
    id: string,
  ): void {
    const row = rows.get(id);
    if (row) rows.set(id, { ...row, deleted: true, seq: this.seq });
  }
}

describe('SpaceStore', () => {
  let server: FakeServer;
  let rejected: string[];
  let store: SpaceStore;
  let ids: number;
  const newId = () => `op-${(ids += 1)}`;

  beforeEach(() => {
    server = new FakeServer();
    rejected = [];
    ids = 0;
    store = new SpaceStore({
      transport: server,
      newId,
      onRejected: (reason) => rejected.push(reason),
    });
  });

  it('shows a write at once and keeps it after the server confirms', async () => {
    const writing = store.putExpense('a', fields());
    expect(store.getSnapshot().expenses.map((e) => e.id)).toEqual(['a']);
    expect(store.getSnapshot().pending).toBe(1);

    await writing;
    expect(store.getSnapshot()).toMatchObject({
      loaded: true,
      status: 'idle',
      pending: 0,
      expenses: [{ id: 'a', totalCents: 217000 }],
    });
  });

  it('keeps the write and retries it after the connection returns', async () => {
    server.down = true;
    await store.putExpense('a', fields());
    expect(store.getSnapshot()).toMatchObject({
      loaded: false,
      status: 'offline',
      pending: 1,
    });
    expect(store.getSnapshot().expenses).toHaveLength(1);

    server.down = false;
    await store.sync();
    expect(store.getSnapshot()).toMatchObject({ status: 'idle', pending: 0 });
    expect(server.expenses.has('a')).toBe(true);
    expect(server.pushes).toHaveLength(1);
  });

  it('sends queued writes in the order they were made', async () => {
    server.down = true;
    await store.putExpense('a', fields({ totalCents: 1 }));
    await store.putExpense('a', fields({ totalCents: 2 }));
    await store.removeExpense('b');
    server.down = false;
    await store.sync();
    expect(server.pushes[0].map((op) => op.type)).toEqual([
      'expense.put',
      'expense.put',
      'expense.delete',
    ]);
    expect(store.getSnapshot().expenses).toMatchObject([
      { id: 'a', totalCents: 2 },
    ]);
  });

  it('gives every queued operation an id of its own', async () => {
    server.down = true;
    await store.putExpense('a', fields());
    await store.putExpense('a', fields());
    await store.putExpenses([
      { id: 'b', fields: fields() },
      { id: 'c', fields: fields() },
    ]);
    server.down = false;
    await store.sync();
    const opIds = server.pushes[0].map((op) => op.opId);
    expect(opIds).toEqual(['op-1', 'op-2', 'op-3', 'op-4']);
  });

  it('drains a long queue in slices the server accepts, in order', async () => {
    const total = LEDGER_LIMITS.maxOperations + 1;
    server.down = true;
    for (let index = 0; index < total; index += 1) {
      await store.putExpense(`e${index}`, fields({ totalCents: index + 1 }));
    }
    server.down = false;
    await store.sync();

    expect(server.pushes.map((slice) => slice.length)).toEqual([
      LEDGER_LIMITS.maxOperations,
      1,
    ]);
    expect(server.pushes.flat().map((op) => op.id)).toEqual(
      Array.from({ length: total }, (_, index) => `e${index}`),
    );
    expect(store.getSnapshot()).toMatchObject({ status: 'idle', pending: 0 });
    expect(store.getSnapshot().expenses).toHaveLength(total);
  });

  it('re-sends under the same operation id when the pull fails after the push', async () => {
    server.pullFailure = new ApiError(0, 'offline');
    await store.putExpense('a', fields());
    expect(store.getSnapshot()).toMatchObject({
      status: 'offline',
      pending: 1,
    });
    expect(server.expenses.has('a')).toBe(true);

    server.pullFailure = null;
    await store.sync();
    expect(server.pushes).toHaveLength(2);
    expect(server.pushes[1][0].opId).toBe(server.pushes[0][0].opId);
    expect(server.applied.size).toBe(1);
    expect(store.getSnapshot()).toMatchObject({
      status: 'idle',
      pending: 0,
      expenses: [{ id: 'a' }],
    });
  });

  it('keeps an operation the server did not answer for', async () => {
    const transport: SpaceTransport = {
      pull: (since) => server.pull(since),
      push: async (operations) => ({
        results: (await server.push(operations)).results.slice(0, 1),
      }),
    };
    const partial = new SpaceStore({ transport, newId });
    server.down = true;
    await partial.putExpense('a', fields());
    await partial.putExpense('b', fields());
    server.down = false;
    await partial.sync();
    expect(partial.getSnapshot().pending).toBe(1);
  });

  it('says the sync failed when the server answers with an error', async () => {
    server.pushFailure = new ApiError(500, 'Algo deu errado.');
    await store.putExpense('a', fields());
    expect(store.getSnapshot()).toMatchObject({
      loaded: false,
      status: 'failed',
      pending: 1,
    });
  });

  it('turns an unexpected error into a failed status, not a rejection', async () => {
    server.pullFailure = new TypeError('boom');
    await expect(store.sync()).resolves.toBeUndefined();
    expect(store.getSnapshot()).toMatchObject({
      loaded: false,
      status: 'failed',
    });

    server.pullFailure = null;
    await store.sync();
    expect(store.getSnapshot()).toMatchObject({ loaded: true, status: 'idle' });
  });

  it('undoes a refused write and says why', async () => {
    await store.putExpense('a', fields());
    server.refuse = 'Categoria não encontrada.';
    await store.putExpense('a', fields({ totalCents: 5 }));
    expect(store.getSnapshot().expenses).toMatchObject([
      { id: 'a', totalCents: 217000 },
    ]);
    expect(store.getSnapshot().pending).toBe(0);
    expect(rejected).toEqual(['Categoria não encontrada.']);
  });

  it('drops a row the feed marks as deleted', async () => {
    await store.putExpense('a', fields());
    await store.removeExpense('a');
    expect(store.getSnapshot().expenses).toEqual([]);
    expect(server.expenses.get('a')?.deleted).toBe(true);
  });

  it('writes, edits and removes an income', async () => {
    const writing = store.putIncome('i', salary());
    expect(store.getSnapshot().incomes).toMatchObject([{ id: 'i' }]);
    await writing;
    await store.putIncome('i', salary({ amountCents: 700000 }));
    expect(store.getSnapshot().incomes).toMatchObject([
      { id: 'i', amountCents: 700000, deleted: false },
    ]);
    expect(server.pushes.flat().map((op) => op.type)).toEqual([
      'income.put',
      'income.put',
    ]);

    const removing = store.removeIncome('i');
    expect(store.getSnapshot().incomes).toEqual([]);
    await removing;
    expect(store.getSnapshot().incomes).toEqual([]);
    expect(server.incomes.get('i')?.deleted).toBe(true);
  });

  it('follows a category through rename, archive and removal', async () => {
    server.setCategory(category());
    server.setCategory(category({ id: 'food', name: 'Mercado', position: 1 }));
    await store.sync();
    expect(store.getSnapshot().categories.map((c) => c.id)).toEqual([
      'home',
      'food',
    ]);

    server.setCategory(category({ name: 'Casa', archived: true }));
    server.setCategory(category({ id: 'food', deleted: true }));
    await store.sync();
    expect(store.getSnapshot().categories).toEqual([
      category({ name: 'Casa', archived: true }),
    ]);
  });

  it('picks up what another device wrote', async () => {
    await store.sync();
    const other = new SpaceStore({ transport: server, newId });
    await other.putExpense('b', fields({ name: 'Mercado' }));
    await store.sync();
    expect(store.getSnapshot().expenses.map((e) => e.name)).toEqual([
      'Mercado',
    ]);
  });

  it('does not lose a write made while a sync is running', async () => {
    const first = store.putExpense('a', fields());
    const second = store.putExpense('b', fields());
    await Promise.all([first, second]);
    await store.sync();
    expect(store.getSnapshot().pending).toBe(0);
    expect([...server.expenses.keys()].sort()).toEqual(['a', 'b']);
  });

  it('tells subscribers and hands back a stable snapshot between changes', async () => {
    const listener = jest.fn();
    const stop = store.subscribe(listener);
    const before = store.getSnapshot();
    expect(store.getSnapshot()).toBe(before);
    await store.putExpense('a', fields());
    expect(listener).toHaveBeenCalled();
    expect(store.getSnapshot()).not.toBe(before);

    stop();
    listener.mockClear();
    await store.putExpense('b', fields());
    expect(listener).not.toHaveBeenCalled();
  });
});

const reserve = (over: Partial<GoalFields> = {}): GoalFields => ({
  name: 'Reserva',
  fixedCents: 50000,
  percentBps: 0,
  startMonth: '2026-12',
  endMonth: null,
  ...over,
});

describe('SpaceStore beyond expenses and incomes', () => {
  let server: FakeServer;
  let store: SpaceStore;
  let ids: number;

  beforeEach(() => {
    server = new FakeServer();
    ids = 0;
    store = new SpaceStore({
      transport: server,
      newId: () => `op-${(ids += 1)}`,
    });
  });

  it('shows goals and what was put in them before the server answers', async () => {
    server.down = true;
    await store.apply([
      { type: 'goal.put', id: 'g', data: reserve() },
      {
        type: 'contribution.put',
        id: 'c',
        data: { goalId: 'g', month: '2026-12', amountCents: 20000 },
      },
    ]);

    expect(store.getSnapshot()).toMatchObject({
      pending: 2,
      goals: [{ id: 'g', name: 'Reserva', deleted: false }],
      contributions: [{ id: 'c', amountCents: 20000 }],
    });

    server.down = false;
    await store.sync();
    expect(store.getSnapshot()).toMatchObject({ pending: 0, status: 'idle' });
    expect(store.getSnapshot().goals).toHaveLength(1);
    expect(server.contributions.has('c')).toBe(true);
  });

  it('takes a deleted goal and its amounts out of the view', async () => {
    await store.apply([
      { type: 'goal.put', id: 'g', data: reserve() },
      {
        type: 'contribution.put',
        id: 'c',
        data: { goalId: 'g', month: '2026-12', amountCents: 20000 },
      },
    ]);
    await store.apply([
      { type: 'contribution.delete', id: 'c' },
      { type: 'goal.delete', id: 'g' },
    ]);

    expect(store.getSnapshot()).toMatchObject({ goals: [], contributions: [] });
  });

  const trip = { name: 'Viagem', targetCents: 1000000, featured: true };

  it('keeps one objective featured, before and after the server answers', async () => {
    server.down = true;
    await store.apply([
      { type: 'objective.put', id: 'trip', data: trip },
      { type: 'objective.put', id: 'car', data: { ...trip, name: 'Carro' } },
    ]);
    const featured = () =>
      store
        .getSnapshot()
        .objectives.filter((item) => item.featured)
        .map((item) => item.id);
    expect(featured()).toEqual(['car']);

    server.down = false;
    await store.sync();
    expect(store.getSnapshot().objectives).toHaveLength(2);
    expect(featured()).toEqual(['car']);
  });

  it('takes a deleted objective and its deposits out of the view', async () => {
    const deposit = {
      objectiveId: 'trip',
      month: '2026-12',
      amountCents: 5000,
    };
    server.down = true;
    await store.apply([
      { type: 'objective.put', id: 'trip', data: trip },
      { type: 'deposit.put', id: 'd1', data: deposit },
      { type: 'deposit.put', id: 'd2', data: deposit },
      { type: 'deposit.delete', id: 'd2' },
    ]);
    expect(store.getSnapshot().deposits.map((item) => item.id)).toEqual(['d1']);

    await store.apply([{ type: 'objective.delete', id: 'trip' }]);
    expect(store.getSnapshot()).toMatchObject({ objectives: [], deposits: [] });

    server.down = false;
    await store.sync();
    expect(store.getSnapshot()).toMatchObject({ objectives: [], deposits: [] });
  });

  it('has one opening balance: the last one written', async () => {
    await store.apply([
      {
        type: 'opening.put',
        id: 'o1',
        data: { month: '2026-01', amountCents: 100 },
      },
    ]);
    await store.apply([
      {
        type: 'opening.put',
        id: 'o2',
        data: { month: '2026-03', amountCents: -500 },
      },
    ]);
    expect(store.getSnapshot().openingBalances).toEqual([
      { id: 'o2', month: '2026-03', amountCents: -500, deleted: false },
    ]);

    await store.apply([{ type: 'opening.delete', id: 'o2' }]);
    expect(store.getSnapshot().openingBalances).toEqual([]);
  });

  it('puts a new category after the ones it has, keeping an edited one in place', async () => {
    server.setCategory(category());
    await store.sync();
    server.down = true;
    await store.apply([
      {
        type: 'category.put',
        id: 'pet',
        data: { name: 'Pet', color: 'sage', icon: 'dots', archived: false },
      },
      {
        type: 'category.put',
        id: 'home',
        data: { name: 'Casa', color: 'rust', icon: 'home', archived: true },
      },
    ]);

    expect(
      store
        .getSnapshot()
        .categories.map(({ id, name, position, archived }) => ({
          id,
          name,
          position,
          archived,
        }))
        .sort((a, b) => a.position - b.position),
    ).toEqual([
      { id: 'home', name: 'Casa', position: 0, archived: true },
      { id: 'pet', name: 'Pet', position: 1, archived: false },
    ]);
  });

  it('does nothing when asked to apply nothing', async () => {
    await store.apply([]);

    expect(server.pushes).toEqual([]);
  });
});

const DAY = 24 * 60 * 60 * 1000;

class FakeDisk implements SpacePersistence {
  base: SavedBase | null = null;
  queue: QueuedOperation[] = [];
  baseSaves = 0;
  broken = false;

  private copy<T>(value: T): T {
    if (this.broken) throw new Error('disk');
    return JSON.parse(JSON.stringify(value)) as T;
  }

  async load() {
    return this.copy({ base: this.base, queue: this.queue });
  }

  async saveBase(base: SavedBase): Promise<void> {
    this.base = this.copy(base);
    this.baseSaves += 1;
  }

  async saveQueue(queue: QueuedOperation[]): Promise<void> {
    this.queue = this.copy(queue);
  }
}

describe('SpaceStore on a device', () => {
  let server: FakeServer;
  let disk: FakeDisk;
  let clock: number;
  let discarded: number[];
  let saveFailures: number;
  let ids: number;

  const open = () =>
    new SpaceStore({
      transport: server,
      newId: () => `op-${(ids += 1)}`,
      persistence: disk,
      now: () => clock,
      onDiscarded: (count) => discarded.push(count),
      onSaveFailed: () => (saveFailures += 1),
    });

  beforeEach(() => {
    server = new FakeServer();
    disk = new FakeDisk();
    clock = 1_000_000;
    discarded = [];
    saveFailures = 0;
    ids = 0;
  });

  it('starts empty when the device has nothing saved', async () => {
    const store = open();
    await store.restore();

    expect(store.getSnapshot()).toMatchObject({ loaded: false, pending: 0 });
  });

  it('brings the data and the queue back after the app closes offline', async () => {
    const first = open();
    await first.putExpense('a', fields());
    server.down = true;
    await first.putIncome('s', salary());

    const second = open();
    await second.restore();
    expect(second.getSnapshot()).toMatchObject({
      loaded: true,
      pending: 1,
      expenses: [{ id: 'a' }],
      incomes: [{ id: 's' }],
    });

    server.down = false;
    await second.sync();
    expect(second.getSnapshot()).toMatchObject({ status: 'idle', pending: 0 });
    expect(server.incomes.has('s')).toBe(true);
  });

  it('reads a base saved before objectives existed', async () => {
    const first = open();
    await first.putExpense('a', fields());
    const { objectives, deposits, openingBalances, ...old } = disk.base!.data;
    disk.base = { ...disk.base!, data: old as SavedBase['data'] };

    const second = open();
    await second.restore();
    await second.sync();
    expect(second.getSnapshot()).toMatchObject({
      status: 'idle',
      expenses: [{ id: 'a' }],
      objectives: [],
      deposits: [],
      openingBalances: [],
    });
  });

  it('asks the server only for what changed since the saved cursor', async () => {
    const first = open();
    await first.putExpense('a', fields());
    const pull = jest.spyOn(server, 'pull');

    const second = open();
    await second.restore();
    await second.sync();

    expect(pull).toHaveBeenLastCalledWith(disk.base?.cursor);
    expect(disk.base?.cursor).toBeGreaterThan(0);
    expect(second.getSnapshot().expenses).toHaveLength(1);
  });

  it('resends a saved operation under the same id, so it lands once', async () => {
    const first = open();
    server.down = true;
    await first.putExpense('a', fields());
    const [queued] = disk.queue;

    server.down = false;
    const second = open();
    await second.restore();
    await second.sync();

    expect(server.pushes[0][0].opId).toBe(queued.operation.opId);
    expect(server.applied.size).toBe(1);
  });

  it('saves the queue before the network answers', async () => {
    server.down = true;
    const store = open();
    await store.putExpense('a', fields());

    expect(disk.queue).toHaveLength(1);
    expect(disk.queue[0].queuedAt).toBe(clock);
    expect(disk.baseSaves).toBe(0);
  });

  it('leaves the base alone when a sync brings nothing new', async () => {
    const store = open();
    await store.putExpense('a', fields());
    const saves = disk.baseSaves;
    await store.sync();

    expect(disk.baseSaves).toBe(saves);
  });

  it('keeps a queue made before the space was ever loaded', async () => {
    server.down = true;
    await open().putExpense('a', fields());

    const second = open();
    await second.restore();
    expect(second.getSnapshot()).toMatchObject({ loaded: false, pending: 1 });
  });

  it('discards an operation that waited past the limit and says how many', async () => {
    server.down = true;
    const store = open();
    await store.putExpense('old', fields());
    clock += OFFLINE_LIMITS.queueMaxAgeDays * DAY - 1;
    await store.putExpense('new', fields());
    expect(discarded).toEqual([]);

    clock += 2;
    server.down = false;
    await store.sync();

    expect(discarded).toEqual([1]);
    expect(server.expenses.has('old')).toBe(false);
    expect(server.expenses.has('new')).toBe(true);
    expect(store.getSnapshot().expenses.map((e) => e.id)).toEqual(['new']);
    expect(disk.queue).toEqual([]);
  });

  it('drops the expired operation even while still offline', async () => {
    server.down = true;
    const store = open();
    await store.putExpense('old', fields());
    clock += OFFLINE_LIMITS.queueMaxAgeDays * DAY + 1;
    await store.sync();

    expect(discarded).toEqual([1]);
    expect(store.getSnapshot()).toMatchObject({ pending: 0, expenses: [] });
  });

  it('keeps working in memory and warns once when the device cannot save', async () => {
    disk.broken = true;
    const store = open();
    await store.restore();
    await store.putExpense('a', fields());
    await store.putExpense('b', fields());

    expect(store.getSnapshot()).toMatchObject({ status: 'idle', pending: 0 });
    expect(store.getSnapshot().expenses).toHaveLength(2);
    expect(saveFailures).toBe(1);

    disk.broken = false;
    await store.putExpense('c', fields());
    disk.broken = true;
    await store.putExpense('d', fields());
    expect(saveFailures).toBe(2);
  });
});

describe('one featured objective and one opening balance (shared/objectives.json)', () => {
  const empty = withPending(
    {
      categories: [],
      expenses: [],
      incomes: [],
      goals: [],
      contributions: [],
      objectives: [],
      deposits: [],
      openingBalances: [],
    },
    [],
  );

  it.each(shared.single.featured)('$puts leaves $featured', (item) => {
    const view = withPending(
      empty,
      item.puts.map(({ key, featured }, index) => ({
        opId: String(index),
        type: 'objective.put',
        id: key,
        data: { name: key, targetCents: 100, featured },
      })),
    );
    expect(
      view.objectives.filter((row) => row.featured).map((row) => row.id),
    ).toEqual(item.featured);
  });

  it.each(shared.single.opening)('$puts leaves $live', (item) => {
    const view = withPending(
      empty,
      item.puts.map((id, index) => ({
        opId: String(index),
        type: 'opening.put',
        id,
        data: { month: '2026-12', amountCents: index },
      })),
    );
    expect(view.openingBalances.map((row) => row.id)).toEqual(item.live);
  });
});
