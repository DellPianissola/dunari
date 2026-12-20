import type {
  CategoryView,
  ChangeFeed,
  ChangeOperation,
  ExpenseFields,
  ExpenseView,
  IncomeFields,
  IncomeView,
  OperationResult,
  PushChangesResult,
} from '@dunari/contracts/ledger';
import { isOffline } from '../api/client';
import type { ExpenseWrite } from '../lib/entryForms';
import { LEDGER_LIMITS } from '../lib/limits';

export interface SpaceData {
  categories: CategoryView[];
  expenses: ExpenseView[];
  incomes: IncomeView[];
}

export type SyncStatus = 'idle' | 'syncing' | 'offline' | 'failed';

export interface SpaceSnapshot extends SpaceData {
  loaded: boolean;
  status: SyncStatus;
  pending: number;
}

export interface SpaceTransport {
  pull(since: number): Promise<ChangeFeed>;
  push(operations: ChangeOperation[]): Promise<PushChangesResult>;
}

export interface SpaceStoreOptions {
  transport: SpaceTransport;
  newId: () => string;
  onRejected?: (reason: string) => void;
}

type Draft<T = ChangeOperation> = T extends unknown ? Omit<T, 'opId'> : never;

const REJECTED = 'A mudança foi recusada.';

const EMPTY: SpaceData = { categories: [], expenses: [], incomes: [] };

function merged<T extends { id: string }>(
  current: T[],
  incoming: T[],
  gone: (row: T) => boolean,
): T[] {
  const ids = new Set(incoming.map((row) => row.id));
  return [
    ...current.filter((row) => !ids.has(row.id)),
    ...incoming.filter((row) => !gone(row)),
  ];
}

function put<T extends { id: string }>(rows: T[], row: T): T[] {
  return [...rows.filter((other) => other.id !== row.id), row];
}

export function withPending(
  data: SpaceData,
  pending: ChangeOperation[],
): SpaceData {
  return pending.reduce<SpaceData>((view, operation) => {
    const { id } = operation;
    switch (operation.type) {
      case 'expense.put':
        return {
          ...view,
          expenses: put(view.expenses, {
            ...operation.data,
            id,
            deleted: false,
          }),
        };
      case 'expense.delete':
        return { ...view, expenses: view.expenses.filter((e) => e.id !== id) };
      case 'income.put':
        return {
          ...view,
          incomes: put(view.incomes, { ...operation.data, id, deleted: false }),
        };
      case 'income.delete':
        return { ...view, incomes: view.incomes.filter((i) => i.id !== id) };
    }
  }, data);
}

export class SpaceStore {
  private confirmed: SpaceData = EMPTY;
  private cursor = 0;
  private pending: ChangeOperation[] = [];
  private loaded = false;
  private status: SyncStatus = 'idle';
  private running: Promise<void> | null = null;
  private again = false;
  private snapshot: SpaceSnapshot;
  private readonly listeners = new Set<() => void>();

  constructor(private readonly options: SpaceStoreOptions) {
    this.snapshot = this.build();
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getSnapshot = (): SpaceSnapshot => this.snapshot;

  putExpense(id: string, data: ExpenseFields): Promise<void> {
    return this.write({ type: 'expense.put', id, data });
  }

  putExpenses(writes: ExpenseWrite[]): Promise<void> {
    return this.write(
      ...writes.map(({ id, fields }): Draft => ({
        type: 'expense.put',
        id,
        data: fields,
      })),
    );
  }

  removeExpense(id: string): Promise<void> {
    return this.write({ type: 'expense.delete', id });
  }

  putIncome(id: string, data: IncomeFields): Promise<void> {
    return this.write({ type: 'income.put', id, data });
  }

  removeIncome(id: string): Promise<void> {
    return this.write({ type: 'income.delete', id });
  }

  sync(): Promise<void> {
    if (this.running) {
      this.again = true;
      return this.running;
    }
    this.running = this.run().finally(() => {
      this.running = null;
      if (this.again) {
        this.again = false;
        void this.sync();
      }
    });
    return this.running;
  }

  private write(...drafts: Draft[]): Promise<void> {
    const queued = drafts.map((draft): ChangeOperation => ({
      ...draft,
      opId: this.options.newId(),
    }));
    this.pending = [...this.pending, ...queued];
    this.emit();
    return this.sync();
  }

  private async push(batch: ChangeOperation[]): Promise<OperationResult[]> {
    const { maxOperations } = LEDGER_LIMITS;
    const results: OperationResult[] = [];
    for (let start = 0; start < batch.length; start += maxOperations) {
      const slice = batch.slice(start, start + maxOperations);
      results.push(...(await this.options.transport.push(slice)).results);
    }
    return results;
  }

  private async run(): Promise<void> {
    this.status = 'syncing';
    this.emit();
    try {
      const results = await this.push(this.pending);
      const feed = await this.options.transport.pull(this.cursor);
      this.confirmed = {
        categories: merged(
          this.confirmed.categories,
          feed.categories,
          (c) => c.deleted,
        ),
        expenses: merged(
          this.confirmed.expenses,
          feed.expenses,
          (e) => e.deleted,
        ),
        incomes: merged(this.confirmed.incomes, feed.incomes, (i) => i.deleted),
      };
      this.cursor = feed.cursor;
      const settled = new Set(results.map((result) => result.opId));
      this.pending = this.pending.filter(
        (operation) => !settled.has(operation.opId),
      );
      this.loaded = true;
      this.status = 'idle';
      this.emit();
      for (const result of results) {
        if (result.status === 'rejected') {
          this.options.onRejected?.(result.reason ?? REJECTED);
        }
      }
    } catch (error) {
      this.status = isOffline(error) ? 'offline' : 'failed';
      this.emit();
    }
  }

  private build(): SpaceSnapshot {
    return {
      ...withPending(this.confirmed, this.pending),
      loaded: this.loaded,
      status: this.status,
      pending: this.pending.length,
    };
  }

  private emit(): void {
    this.snapshot = this.build();
    this.listeners.forEach((listener) => listener());
  }
}
