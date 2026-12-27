import type {
  BudgetView,
  CategoryView,
  ChangeFeed,
  ChangeOperation,
  ContributionView,
  DepositView,
  Draft,
  ExpenseView,
  GoalView,
  IncomeView,
  ObjectiveView,
  OpeningBalanceView,
  OperationResult,
  PaymentMethodView,
  PushChangesResult,
} from '@dunari/contracts/ledger';
import { isGone, isOffline } from '../api/client';
import { DAY_MS } from '../constants';
import { LEDGER_LIMITS, OFFLINE_LIMITS } from '../lib/limits';

export interface SpaceData {
  categories: CategoryView[];
  paymentMethods: PaymentMethodView[];
  expenses: ExpenseView[];
  incomes: IncomeView[];
  goals: GoalView[];
  contributions: ContributionView[];
  budgets: BudgetView[];
  objectives: ObjectiveView[];
  deposits: DepositView[];
  openingBalances: OpeningBalanceView[];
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

export interface QueuedOperation {
  operation: ChangeOperation;
  queuedAt: number;
}

export interface SavedBase {
  cursor: number;
  data: SpaceData;
}

export interface SavedSpace {
  base: SavedBase | null;
  queue: QueuedOperation[];
}

export interface SpacePersistence {
  load(): Promise<SavedSpace>;
  saveBase(base: SavedBase): Promise<void>;
  saveQueue(queue: QueuedOperation[]): Promise<void>;
}

export interface SpaceStoreOptions {
  transport: SpaceTransport;
  newId: () => string;
  onRejected?: (reason: string, count: number) => void;
  onGone?: () => void;
  persistence?: SpacePersistence;
  now?: () => number;
  onDiscarded?: (count: number) => void;
  onSaveFailed?: () => void;
}

const REJECTED = 'A mudança foi recusada.';
const QUEUE_MAX_AGE_MS = OFFLINE_LIMITS.queueMaxAgeDays * DAY_MS;

const EMPTY: SpaceData = {
  categories: [],
  paymentMethods: [],
  expenses: [],
  incomes: [],
  goals: [],
  contributions: [],
  budgets: [],
  objectives: [],
  deposits: [],
  openingBalances: [],
};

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
      case 'category.put': {
        const known = view.categories.find((category) => category.id === id);
        const last = Math.max(-1, ...view.categories.map((c) => c.position));
        return {
          ...view,
          categories: put(view.categories, {
            position: last + 1,
            ...known,
            ...operation.data,
            id,
            deleted: false,
          }),
        };
      }
      case 'paymentMethod.put': {
        const methods = view.paymentMethods;
        const known = methods.find((method) => method.id === id);
        const last = Math.max(-1, ...methods.map((m) => m.position));
        return {
          ...view,
          paymentMethods: put(methods, {
            position: last + 1,
            ...known,
            ...operation.data,
            id,
            deleted: false,
          }),
        };
      }
      case 'goal.put':
        return {
          ...view,
          goals: put(view.goals, { ...operation.data, id, deleted: false }),
        };
      case 'goal.delete':
        return { ...view, goals: view.goals.filter((g) => g.id !== id) };
      case 'contribution.put':
        return {
          ...view,
          contributions: put(view.contributions, {
            ...operation.data,
            id,
            deleted: false,
          }),
        };
      case 'contribution.delete':
        return {
          ...view,
          contributions: view.contributions.filter((c) => c.id !== id),
        };
      case 'budget.put':
        return {
          ...view,
          budgets: put(view.budgets, { ...operation.data, id, deleted: false }),
        };
      case 'budget.delete':
        return { ...view, budgets: view.budgets.filter((b) => b.id !== id) };
      case 'objective.put': {
        const others = operation.data.featured
          ? view.objectives.map((other) => ({ ...other, featured: false }))
          : view.objectives;
        return {
          ...view,
          objectives: put(others, { ...operation.data, id, deleted: false }),
        };
      }
      case 'objective.delete':
        return {
          ...view,
          objectives: view.objectives.filter((o) => o.id !== id),
          deposits: view.deposits.filter((d) => d.objectiveId !== id),
        };
      case 'deposit.put':
        return {
          ...view,
          deposits: put(view.deposits, {
            ...operation.data,
            id,
            deleted: false,
          }),
        };
      case 'deposit.delete':
        return { ...view, deposits: view.deposits.filter((d) => d.id !== id) };
      case 'opening.put':
        return {
          ...view,
          openingBalances: [{ ...operation.data, id, deleted: false }],
        };
      case 'opening.delete':
        return {
          ...view,
          openingBalances: view.openingBalances.filter((o) => o.id !== id),
        };
    }
  }, data);
}

export class SpaceStore {
  private confirmed: SpaceData = EMPTY;
  private cursor = 0;
  private queue: QueuedOperation[] = [];
  private loaded = false;
  private saving: Promise<void> = Promise.resolve();
  private saveFailing = false;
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

  apply(drafts: Draft[]): Promise<void> {
    return drafts.length > 0 ? this.write(...drafts) : Promise.resolve();
  }

  async restore(): Promise<void> {
    const saved = await this.options.persistence?.load().catch(() => null);
    if (!saved) return;
    this.queue = saved.queue;
    if (saved.base) {
      this.confirmed = { ...EMPTY, ...saved.base.data };
      this.cursor = saved.base.cursor;
      this.loaded = true;
    }
    this.emit();
  }

  sync(): Promise<void> {
    if (this.running) {
      this.again = true;
      return this.running;
    }
    const settled = this.run().then(() => this.saving);
    this.running = settled.finally(() => {
      this.running = null;
      if (this.again) {
        this.again = false;
        void this.sync();
      }
    });
    return this.running;
  }

  private write(...drafts: Draft[]): Promise<void> {
    const queuedAt = this.now();
    const queued = drafts.map((draft): QueuedOperation => ({
      operation: { ...draft, opId: this.options.newId() },
      queuedAt,
    }));
    this.queue = [...this.queue, ...queued];
    this.persist('queue');
    this.emit();
    return this.sync();
  }

  private now(): number {
    return (this.options.now ?? Date.now)();
  }

  private get pending(): ChangeOperation[] {
    return this.queue.map(({ operation }) => operation);
  }

  private persist(...parts: ('base' | 'queue')[]): void {
    const { persistence } = this.options;
    if (!persistence || parts.length === 0) return;
    const base = { cursor: this.cursor, data: this.confirmed };
    const { queue } = this;
    this.saving = this.saving
      .then(async () => {
        if (parts.includes('base')) await persistence.saveBase(base);
        if (parts.includes('queue')) await persistence.saveQueue(queue);
      })
      .then(
        () => {
          this.saveFailing = false;
        },
        () => {
          if (!this.saveFailing) this.options.onSaveFailed?.();
          this.saveFailing = true;
        },
      );
  }

  private expire(): void {
    const limit = this.now() - QUEUE_MAX_AGE_MS;
    const kept = this.queue.filter(({ queuedAt }) => queuedAt >= limit);
    const discarded = this.queue.length - kept.length;
    if (discarded === 0) return;
    this.queue = kept;
    this.persist('queue');
    this.emit();
    this.options.onDiscarded?.(discarded);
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
    this.expire();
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
        paymentMethods: merged(
          this.confirmed.paymentMethods,
          feed.paymentMethods,
          (m) => m.deleted,
        ),
        expenses: merged(
          this.confirmed.expenses,
          feed.expenses,
          (e) => e.deleted,
        ),
        incomes: merged(this.confirmed.incomes, feed.incomes, (i) => i.deleted),
        goals: merged(this.confirmed.goals, feed.goals, (g) => g.deleted),
        contributions: merged(
          this.confirmed.contributions,
          feed.contributions,
          (c) => c.deleted,
        ),
        budgets: merged(this.confirmed.budgets, feed.budgets, (b) => b.deleted),
        objectives: merged(
          this.confirmed.objectives,
          feed.objectives,
          (o) => o.deleted,
        ),
        deposits: merged(
          this.confirmed.deposits,
          feed.deposits,
          (d) => d.deleted,
        ),
        openingBalances: merged(
          this.confirmed.openingBalances,
          feed.openingBalances,
          (o) => o.deleted,
        ),
      };
      const moved = feed.cursor !== this.cursor;
      this.cursor = feed.cursor;
      const settled = new Set(results.map((result) => result.opId));
      this.queue = this.queue.filter(
        ({ operation }) => !settled.has(operation.opId),
      );
      this.loaded = true;
      this.status = 'idle';
      this.persist(
        ...(moved ? (['base'] as const) : []),
        ...(settled.size > 0 ? (['queue'] as const) : []),
      );
      this.emit();
      const refused = new Map<string, number>();
      for (const result of results) {
        if (result.status !== 'rejected') continue;
        const reason = result.reason ?? REJECTED;
        refused.set(reason, (refused.get(reason) ?? 0) + 1);
      }
      refused.forEach((count, reason) =>
        this.options.onRejected?.(reason, count),
      );
    } catch (error) {
      this.status = isOffline(error) ? 'offline' : 'failed';
      this.emit();
      if (isGone(error)) this.options.onGone?.();
    }
  }

  private build(): SpaceSnapshot {
    return {
      ...withPending(this.confirmed, this.pending),
      loaded: this.loaded,
      status: this.status,
      pending: this.queue.length,
    };
  }

  private emit(): void {
    this.snapshot = this.build();
    this.listeners.forEach((listener) => listener());
  }
}
