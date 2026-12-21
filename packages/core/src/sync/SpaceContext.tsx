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
} from '@dunari/contracts/ledger';
import type { SpaceView } from '@dunari/contracts/spaces';
import { isOffline } from '../api/client';
import { listSpaces, pullChanges, pushChanges } from '../api/spaces';
import { expenseWrites } from '../lib/entryForms';
import { goalDoneDrafts, goalEndDrafts, goalSaveDrafts } from '../lib/goals';
import type { YearMonth } from '../lib/month';
import { openingOf } from '../lib/objectives';
import { accountStore } from '../auth/localAccount';
import { discardedNotice, SYNC_NOTICES } from '../lib/syncNotices';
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
  addExpenses(entries: ExpenseFields[]): void;
  saveGoal(
    original: GoalView | null,
    fields: GoalFields,
    month: YearMonth,
  ): void;
  endGoal(goal: GoalView, month: YearMonth): void;
  setGoalDone(goalId: string, month: YearMonth, amountCents: number): void;
  saveCategory(original: CategoryView | null, fields: CategoryFields): void;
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
  store: SpaceStore;
}

type Load =
  { state: 'loading' } | { state: 'failed'; reason: LoadFailure } | Opened;

interface Workspace {
  space: SpaceView;
  store: SpaceStore;
  actions: SpaceActions;
}

const WorkspaceContext = createContext<Workspace | null>(null);

function storeFor(spaceId: string, local?: LocalStore): SpaceStore {
  const { notify } = coreConfig();
  return new SpaceStore({
    transport: {
      pull: (since) => pullChanges(spaceId, since),
      push: (operations) => pushChanges(spaceId, operations),
    },
    newId: () => coreConfig().randomUuid(),
    onRejected: (reason) => notify(SYNC_NOTICES.rejected, reason),
    persistence: local && spacePersistence(local, spaceId),
    onDiscarded: (count) =>
      notify(SYNC_NOTICES.discarded, discardedNotice(count)),
    onSaveFailed: () =>
      notify(SYNC_NOTICES.notSaved, SYNC_NOTICES.notSavedDetail),
  });
}

function actionsOf(store: SpaceStore): SpaceActions {
  const newId = () => coreConfig().randomUuid();
  const saved = () => store.getSnapshot().contributions;
  return {
    saveExpense: (original, fields, month) =>
      void store.putExpenses(expenseWrites(original, fields, month, newId)),
    removeExpense: (id) => void store.removeExpense(id),
    saveIncome: (id, fields) => void store.putIncome(id ?? newId(), fields),
    removeIncome: (id) => void store.removeIncome(id),
    addExpenses: (entries) =>
      void store.putExpenses(
        entries.map((fields) => ({ id: newId(), fields })),
      ),
    saveGoal: (original, fields, month) =>
      void store.apply(goalSaveDrafts(original, fields, month, saved(), newId)),
    endGoal: (goal, month) =>
      void store.apply(goalEndDrafts(goal, saved(), month)),
    setGoalDone: (goalId, month, amountCents) =>
      void store.apply(
        goalDoneDrafts(goalId, saved(), month, amountCents, newId),
      ),
    saveCategory: (original, data) =>
      void store.apply([
        { type: 'category.put', id: original?.id ?? newId(), data },
      ]),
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

async function fromDevice(local?: LocalStore): Promise<Opened | null> {
  const [space] = (await savedSpaces(local)) ?? [];
  if (!space) return null;
  const store = storeFor(space.id, local);
  await store.restore();
  return store.getSnapshot().loaded ? { state: 'ready', space, store } : null;
}

async function fromServer(
  known: Opened | null,
  local?: LocalStore,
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
  const [space] = spaces;
  if (!space) return { state: 'failed', reason: 'failed' };
  if (known?.space.id === space.id) {
    void known.store.sync();
    return { ...known, space };
  }
  const store = storeFor(space.id, local);
  await store.restore();
  await store.sync();
  const { loaded, status } = store.getSnapshot();
  if (loaded) return { state: 'ready', space, store };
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
    const open = async () => {
      const known = await fromDevice(local);
      if (known) show(known);
      show(
        await fromServer(known, local).catch((error: unknown): Load => ({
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

  if (load.state === 'loading') return <>{loading}</>;
  if (load.state === 'failed') return <>{failed(retry, load.reason)}</>;
  return (
    <Ready space={load.space} store={load.store}>
      {children}
    </Ready>
  );
}

function Ready({
  space,
  store,
  children,
}: {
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
    () => ({ space, store, actions: actionsOf(store) }),
    [space, store],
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
