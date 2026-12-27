import {
  createContext,
  type ReactNode,
  useContext,
  useDeferredValue,
  useMemo,
  useState,
} from 'react';
import { DEFAULT_ENTRY_ORDER, type EntryOrder } from '../lib/entryGroups';
import {
  filterLedger,
  isFiltering,
  type LedgerFilter,
  NO_FILTER,
  prunedFilter,
  reachesIncomes,
} from '../lib/filters';
import { type SpaceValue, useSpace } from './SpaceContext';

interface FilteredSpace extends SpaceValue {
  filtering: boolean;
  filteringIncomes: boolean;
}

interface FilterValue {
  filter: LedgerFilter;
  setFilter(filter: LedgerFilter): void;
  order: EntryOrder;
  setOrder(order: EntryOrder): void;
}

const FilterContext = createContext<FilterValue>({
  filter: NO_FILTER,
  setFilter: () => undefined,
  order: DEFAULT_ENTRY_ORDER,
  setOrder: () => undefined,
});
const FilteredContext = createContext<FilteredSpace | null>(null);

export function LedgerFilterProvider({ children }: { children: ReactNode }) {
  const space = useSpace();
  const { categories, paymentMethods } = space;
  const { members } = space.space;
  const [picked, setFilter] = useState(NO_FILTER);
  const [order, setOrder] = useState<EntryOrder>(DEFAULT_ENTRY_ORDER);
  const filter = useMemo(
    () => prunedFilter(picked, categories, members, paymentMethods),
    [picked, categories, members, paymentMethods],
  );
  const value = useMemo(
    () => ({ filter, setFilter, order, setOrder }),
    [filter, order],
  );
  const applied = useDeferredValue(filter);
  const filtered = useMemo(
    () => ({
      ...filterLedger(space, applied, members),
      filtering: isFiltering(applied),
      filteringIncomes: reachesIncomes(applied),
    }),
    [space, applied, members],
  );
  return (
    <FilterContext.Provider value={value}>
      <FilteredContext.Provider value={filtered}>
        {children}
      </FilteredContext.Provider>
    </FilterContext.Provider>
  );
}

export function useLedgerFilter(): FilterValue {
  return useContext(FilterContext);
}

export function useFilteredSpace(): FilteredSpace {
  const space = useSpace();
  const filtered = useContext(FilteredContext);
  return useMemo(
    () => filtered ?? { ...space, filtering: false, filteringIncomes: false },
    [filtered, space],
  );
}
