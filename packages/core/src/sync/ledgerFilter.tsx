import {
  createContext,
  type ReactNode,
  useContext,
  useMemo,
  useState,
} from 'react';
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
  filtered: FilteredSpace | null;
}

const FilterContext = createContext<FilterValue>({
  filter: NO_FILTER,
  setFilter: () => undefined,
  filtered: null,
});

export function LedgerFilterProvider({ children }: { children: ReactNode }) {
  const space = useSpace();
  const { categories } = space;
  const { members } = space.space;
  const [picked, setFilter] = useState(NO_FILTER);
  const filter = useMemo(
    () => prunedFilter(picked, categories, members),
    [picked, categories, members],
  );
  const value = useMemo(
    () => ({
      filter,
      setFilter,
      filtered: {
        ...filterLedger(space, filter, members),
        filtering: isFiltering(filter),
        filteringIncomes: reachesIncomes(filter),
      },
    }),
    [space, filter, members],
  );
  return (
    <FilterContext.Provider value={value}>{children}</FilterContext.Provider>
  );
}

export function useLedgerFilter(): Pick<FilterValue, 'filter' | 'setFilter'> {
  return useContext(FilterContext);
}

export function useFilteredSpace(): FilteredSpace {
  const space = useSpace();
  const { filtered } = useContext(FilterContext);
  return useMemo(
    () => filtered ?? { ...space, filtering: false, filteringIncomes: false },
    [filtered, space],
  );
}
