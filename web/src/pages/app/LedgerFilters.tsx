import { FilterBar } from '../../components/FilterBar';
import { useLedgerFilter } from './ledgerFilter';

export function LedgerFilters() {
  const { filter, setFilter } = useLedgerFilter();
  return <FilterBar filter={filter} onFilter={setFilter} />;
}
