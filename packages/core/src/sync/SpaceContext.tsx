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
  ExpenseFields,
  ExpenseView,
  IncomeFields,
} from '@dunari/contracts/ledger';
import type { SpaceView } from '@dunari/contracts/spaces';
import { isOffline } from '../api/client';
import { listSpaces, pullChanges, pushChanges } from '../api/spaces';
import { expenseWrites } from '../lib/entryForms';
import type { YearMonth } from '../lib/month';
import { coreConfig } from '../runtime';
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
  sync(): void;
}

export interface SpaceValue extends SpaceSnapshot, SpaceActions {
  space: SpaceView;
}

export type LoadFailure = 'offline' | 'failed';

type Load =
  | { state: 'loading' }
  | { state: 'failed'; reason: LoadFailure }
  | { state: 'ready'; space: SpaceView; store: SpaceStore };

interface Workspace {
  space: SpaceView;
  store: SpaceStore;
  actions: SpaceActions;
}

const WorkspaceContext = createContext<Workspace | null>(null);

function storeFor(spaceId: string): SpaceStore {
  return new SpaceStore({
    transport: {
      pull: (since) => pullChanges(spaceId, since),
      push: (operations) => pushChanges(spaceId, operations),
    },
    newId: () => coreConfig().randomUuid(),
    onRejected: (reason) => coreConfig().notify('Mudança recusada', reason),
  });
}

function actionsOf(store: SpaceStore): SpaceActions {
  const newId = () => coreConfig().randomUuid();
  return {
    saveExpense: (original, fields, month) =>
      void store.putExpenses(expenseWrites(original, fields, month, newId)),
    removeExpense: (id) => void store.removeExpense(id),
    saveIncome: (id, fields) => void store.putIncome(id ?? newId(), fields),
    removeIncome: (id) => void store.removeIncome(id),
    sync: () => void store.sync(),
  };
}

async function open(): Promise<Load> {
  const [space] = await listSpaces();
  if (!space) return { state: 'failed', reason: 'failed' };
  const store = storeFor(space.id);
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
    open()
      .catch((error: unknown): Load => ({
        state: 'failed',
        reason: isOffline(error) ? 'offline' : 'failed',
      }))
      .then((next) => {
        if (alive) setLoad(next);
      });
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
