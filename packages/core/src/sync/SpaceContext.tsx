import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import type {
  BudgetView,
  CategoryFields,
  CategoryView,
  DepositFields,
  Draft,
  ExpenseFields,
  ExpenseView,
  GoalFields,
  GoalView,
  IncomeFields,
  ObjectiveFields,
  OpeningBalanceFields,
  PaymentMethodFields,
  PaymentMethodView,
} from '@dunari/contracts/ledger';
import type { SpaceView } from '@dunari/contracts/spaces';
import { isOffline } from '../api/client';
import { listSpaces, pullChanges, pushChanges } from '../api/spaces';
import { budgetClearDrafts, budgetSetDrafts } from '../lib/budgetDrafts';
import type { BudgetChange } from '../lib/budgets';
import { type ExpenseWrite, expenseWrites } from '../lib/entryForms';
import {
  goalDoneDrafts,
  goalEndDrafts,
  goalSaveDrafts,
} from '../lib/goalDrafts';
import { monthOf, type YearMonth } from '../lib/month';
import { openingOf } from '../lib/objectives';
import { accountStore } from '../auth/localAccount';
import {
  discardedNotice,
  rejectedNotice,
  SYNC_NOTICES,
} from '../lib/syncNotices';
import { coreConfig, type LocalStore } from '../runtime';
import { rememberSpaces, savedSpaces, spacePersistence } from './localSpace';
import { type SpaceSnapshot, SpaceStore } from './spaceStore';

export interface SpaceActions {
  saveExpense(
    original: ExpenseView | null,
    fields: ExpenseFields,
    month: YearMonth,
  ): void;
  removeExpense(id: string): void;
  saveIncome(id: string | null, fields: IncomeFields): void;
  removeIncome(id: string): void;
  addEntries(expenses: ExpenseFields[], incomes: IncomeFields[]): void;
  saveGoal(
    original: GoalView | null,
    fields: GoalFields,
    month: YearMonth,
  ): void;
  endGoal(goal: GoalView, month: YearMonth): void;
  setGoalDone(goalId: string, month: YearMonth, amountCents: number): void;
  setBudget(change: BudgetChange, month: YearMonth): void;
  clearBudget(budget: BudgetView, month: YearMonth): void;
  saveCategory(original: CategoryView | null, fields: CategoryFields): string;
  savePaymentMethod(
    original: PaymentMethodView | null,
    fields: PaymentMethodFields,
  ): string;
  saveObjective(id: string | null, fields: ObjectiveFields): void;
  removeObjective(id: string): void;
  addDeposit(fields: DepositFields): void;
  removeDeposit(id: string): void;
  saveOpening(fields: OpeningBalanceFields): void;
  removeOpening(): void;
  applyChanges(drafts: Draft[]): void;
  sync(): void;
}

export interface SpaceValue extends SpaceSnapshot, SpaceActions {
  space: SpaceView;
}

export type LoadFailure = 'offline' | 'failed';

interface Opened {
  state: 'ready';
  space: SpaceView;
  spaces: SpaceView[];
  store: SpaceStore;
}

type Load =
  { state: 'loading' } | { state: 'failed'; reason: LoadFailure } | Opened;

export interface SpacesValue {
  spaces: SpaceView[];
  current: SpaceView;
  switchSpace(spaceId: string): void;
  refreshSpaces(): Promise<void>;
}

interface Workspace extends SpacesValue {
  space: SpaceView;
  store: SpaceStore;
  actions: SpaceActions;
}

const WorkspaceContext = createContext<Workspace | null>(null);

const CHOSEN_KEY = 'chosenSpace';
let chosenId: string | null = null;

const includes = (spaces: SpaceView[], spaceId: string): boolean =>
  spaces.some(({ id }) => id === spaceId);

async function chosenAmong(
  spaces: SpaceView[],
  local?: LocalStore,
): Promise<SpaceView | undefined> {
  chosenId ??= (await local?.read(CHOSEN_KEY).catch(() => null)) ?? null;
  return spaces.find((space) => space.id === chosenId) ?? spaces[0];
}

function choose(spaceId: string, local?: LocalStore): void {
  chosenId = spaceId;
  void local?.write(CHOSEN_KEY, spaceId).catch(() => undefined);
}

function unchoose(local?: LocalStore): void {
  chosenId = null;
  void local?.remove(CHOSEN_KEY).catch(() => undefined);
}

type OnGone = (spaceId: string) => void;

async function freshSpaces(
  local: LocalStore | undefined,
): Promise<SpaceView[] | null> {
  try {
    const spaces = await listSpaces();
    await rememberSpaces(local, spaces);
    return spaces;
  } catch {
    return null;
  }
}

function storeFor(
  spaceId: string,
  local: LocalStore | undefined,
  onGone: OnGone,
): SpaceStore {
  const { notify } = coreConfig();
  return new SpaceStore({
    transport: {
      pull: (since) => pullChanges(spaceId, since),
      push: (operations) => pushChanges(spaceId, operations),
    },
    newId: () => coreConfig().randomUuid(),
    onGone: () => onGone(spaceId),
    onRejected: (reason, count) =>
      notify(SYNC_NOTICES.rejected, rejectedNotice(reason, count)),
    persistence: local && spacePersistence(local, spaceId),
    onDiscarded: (count) =>
      notify(SYNC_NOTICES.discarded, discardedNotice(count)),
    onSaveFailed: () =>
      notify(SYNC_NOTICES.notSaved, SYNC_NOTICES.notSavedDetail),
  });
}

const putExpense = ({ id, fields }: ExpenseWrite): Draft => ({
  type: 'expense.put',
  id,
  data: fields,
});

function actionsOf(store: SpaceStore): SpaceActions {
  const newId = () => coreConfig().randomUuid();
  const saved = () => store.getSnapshot().contributions;
  const editIn = (month: YearMonth) => ({
    month,
    today: monthOf(new Date()),
    contributions: saved(),
    newId,
  });
  return {
    saveExpense: (original, fields, month) =>
      void store.apply(
        expenseWrites(original, fields, month, newId).map(putExpense),
      ),
    removeExpense: (id) => void store.apply([{ type: 'expense.delete', id }]),
    saveIncome: (id, data) =>
      void store.apply([{ type: 'income.put', id: id ?? newId(), data }]),
    removeIncome: (id) => void store.apply([{ type: 'income.delete', id }]),
    addEntries: (expenses, incomes) =>
      void store.apply([
        ...expenses.map((fields) => putExpense({ id: newId(), fields })),
        ...incomes.map((data) => ({
          type: 'income.put' as const,
          id: newId(),
          data,
        })),
      ]),
    saveGoal: (original, fields, month) =>
      void store.apply(goalSaveDrafts(original, fields, editIn(month))),
    endGoal: (goal, month) =>
      void store.apply(goalEndDrafts(goal, editIn(month))),
    setGoalDone: (goalId, month, amountCents) =>
      void store.apply(
        goalDoneDrafts(goalId, saved(), month, amountCents, newId),
      ),
    setBudget: ({ categoryId, ...limit }, month) =>
      void store.apply(
        budgetSetDrafts(store.getSnapshot().budgets, limit, {
          categoryId,
          month,
          today: monthOf(new Date()),
          newId,
        }),
      ),
    clearBudget: ({ categoryId }, month) =>
      void store.apply(
        budgetClearDrafts(store.getSnapshot().budgets, {
          categoryId,
          month,
          today: monthOf(new Date()),
          newId,
        }),
      ),
    saveCategory: (original, data) => {
      const id = original?.id ?? newId();
      void store.apply([{ type: 'category.put', id, data }]);
      return id;
    },
    savePaymentMethod: (original, data) => {
      const id = original?.id ?? newId();
      void store.apply([{ type: 'paymentMethod.put', id, data }]);
      return id;
    },
    saveObjective: (id, data) =>
      void store.apply([{ type: 'objective.put', id: id ?? newId(), data }]),
    removeObjective: (id) =>
      void store.apply([{ type: 'objective.delete', id }]),
    addDeposit: (data) =>
      void store.apply([{ type: 'deposit.put', id: newId(), data }]),
    removeDeposit: (id) => void store.apply([{ type: 'deposit.delete', id }]),
    saveOpening: (data) =>
      void store.apply([
        {
          type: 'opening.put',
          id: openingOf(store.getSnapshot().openingBalances)?.id ?? newId(),
          data,
        },
      ]),
    removeOpening: () =>
      void store.apply(
        store
          .getSnapshot()
          .openingBalances.map(({ id }) => ({ type: 'opening.delete', id })),
      ),
    applyChanges: (drafts) => void store.apply(drafts),
    sync: () => void store.sync(),
  };
}

async function fromDevice(
  local: LocalStore | undefined,
  onGone: OnGone,
): Promise<Opened | null> {
  const spaces = (await savedSpaces(local)) ?? [];
  const space = await chosenAmong(spaces, local);
  if (!space) return null;
  const store = storeFor(space.id, local, onGone);
  await store.restore();
  return store.getSnapshot().loaded
    ? { state: 'ready', space, spaces, store }
    : null;
}

async function fromServer(
  known: Opened | null,
  local: LocalStore | undefined,
  onGone: OnGone,
): Promise<Load> {
  let spaces: SpaceView[];
  try {
    spaces = await listSpaces();
  } catch (error) {
    if (!known) throw error;
    void known.store.sync();
    return known;
  }
  await rememberSpaces(local, spaces);
  const space = await chosenAmong(spaces, local);
  if (!space) return { state: 'failed', reason: 'failed' };
  if (known?.space.id === space.id) {
    void known.store.sync();
    return { ...known, space, spaces };
  }
  const store = storeFor(space.id, local, onGone);
  await store.restore();
  await store.sync();
  const { loaded, status } = store.getSnapshot();
  if (loaded) return { state: 'ready', space, spaces, store };
  return {
    state: 'failed',
    reason: status === 'offline' ? 'offline' : 'failed',
  };
}

interface Props {
  children: ReactNode;
  loading: ReactNode;
  failed: (retry: () => void, reason: LoadFailure) => ReactNode;
}

export function SpaceProvider({ children, loading, failed }: Props) {
  const [load, setLoad] = useState<Load>({ state: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    const show = (next: Load) => {
      if (alive) setLoad(next);
    };
    const local = accountStore();
    const onGone = async (spaceId: string) => {
      const spaces = await freshSpaces(local);
      if (!alive || !spaces || includes(spaces, spaceId)) return;
      unchoose(local);
      setAttempt((count) => count + 1);
    };
    const gone: OnGone = (spaceId) => void onGone(spaceId);
    const open = async () => {
      const known = await fromDevice(local, gone);
      if (known) show(known);
      show(
        await fromServer(known, local, gone).catch((error: unknown): Load => ({
          state: 'failed',
          reason: isOffline(error) ? 'offline' : 'failed',
        })),
      );
    };
    void open();
    return () => {
      alive = false;
    };
  }, [attempt]);

  const retry = useCallback(() => {
    setLoad({ state: 'loading' });
    setAttempt((count) => count + 1);
  }, []);

  const opened = load.state === 'ready' ? load : null;
  const refreshSpaces = useCallback(async () => {
    if (!opened) return;
    const spaces = await freshSpaces(accountStore());
    if (!spaces) {
      void opened.store.sync();
      return;
    }
    if (!includes(spaces, opened.space.id)) {
      setAttempt((count) => count + 1);
      return;
    }
    setLoad((current) => {
      if (current.state !== 'ready') return current;
      const space = spaces.find(({ id }) => id === current.space.id);
      return space ? { ...current, space, spaces } : current;
    });
  }, [opened]);
  const switchSpace = useCallback(
    (spaceId: string) => {
      choose(spaceId, accountStore());
      retry();
    },
    [retry],
  );

  if (load.state === 'loading') return <>{loading}</>;
  if (load.state === 'failed') return <>{failed(retry, load.reason)}</>;
  return (
    <Ready
      space={load.space}
      spaces={load.spaces}
      store={load.store}
      switchSpace={switchSpace}
      refreshSpaces={refreshSpaces}
    >
      {children}
    </Ready>
  );
}

function Ready({
  space,
  spaces,
  store,
  switchSpace,
  refreshSpaces,
  children,
}: Omit<SpacesValue, 'current'> & {
  space: SpaceView;
  store: SpaceStore;
  children: ReactNode;
}) {
  useEffect(() => {
    const { onForeground, onReconnect } = coreConfig();
    const pull = () => void store.sync();
    const stops = [onForeground?.(pull), onReconnect?.(pull)];
    return () => stops.forEach((stop) => stop?.());
  }, [store]);

  const workspace = useMemo(
    () => ({
      space,
      current: space,
      spaces,
      store,
      actions: actionsOf(store),
      switchSpace,
      refreshSpaces,
    }),
    [space, spaces, store, switchSpace, refreshSpaces],
  );

  return (
    <WorkspaceContext.Provider value={workspace}>
      {children}
    </WorkspaceContext.Provider>
  );
}

function useWorkspace(hook: string): Workspace {
  const workspace = useContext(WorkspaceContext);
  if (!workspace) throw new Error(`${hook}() fora de <SpaceProvider>.`);
  return workspace;
}

export function useSpaceActions(): SpaceActions {
  return useWorkspace('useSpaceActions').actions;
}

export function useSpaces(): SpacesValue {
  const { spaces, current, switchSpace, refreshSpaces } =
    useWorkspace('useSpaces');
  return useMemo(
    () => ({ spaces, current, switchSpace, refreshSpaces }),
    [spaces, current, switchSpace, refreshSpaces],
  );
}

export function useSpace(): SpaceValue {
  const { space, store, actions } = useWorkspace('useSpace');
  const snapshot = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getSnapshot,
  );
  return useMemo(
    () => ({ ...snapshot, space, ...actions }),
    [snapshot, space, actions],
  );
}
