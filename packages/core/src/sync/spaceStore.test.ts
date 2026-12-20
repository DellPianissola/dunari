import type {
  CategoryView,
  ChangeFeed,
  ChangeOperation,
  ExpenseFields,
  ExpenseView,
  IncomeFields,
  IncomeView,
  OperationResult,
} from '@dunari/contracts/ledger';
import { ApiError } from '../api/client';
import { LEDGER_LIMITS } from '../lib/limits';
import { SpaceStore, type SpaceTransport } from './spaceStore';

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
