import { createContext, type ReactNode, useContext, useState } from 'react';
import {
  filterLedger,
  isFiltering,
  type LedgerFilter,
  NO_FILTER,
  prunedFilter,
  reachesIncomes,
} from '@dunari/core/lib/filters';
import { useSpace } from '@dunari/core/sync/SpaceContext';

interface FilterValue {
  filter: LedgerFilter;
  setFilter(filter: LedgerFilter): void;
}

const FilterContext = createContext<FilterValue>({
  filter: NO_FILTER,
  setFilter: () => undefined,
});

export function LedgerFilterProvider({ children }: { children: ReactNode }) {
  const { categories, space } = useSpace();
  const [picked, setFilter] = useState(NO_FILTER);
  const filter = prunedFilter(picked, categories, space.members);
  return (
    <FilterContext.Provider value={{ filter, setFilter }}>
      {children}
    </FilterContext.Provider>
  );
}

export function useLedgerFilter(): FilterValue {
  return useContext(FilterContext);
}

export function useFilteredSpace() {
  const space = useSpace();
  const { filter } = useLedgerFilter();
  return {
    ...filterLedger(space, filter, space.space.members),
    filtering: isFiltering(filter),
    filteringIncomes: reachesIncomes(filter),
  };
}
