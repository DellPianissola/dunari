import { FilterBar } from '../../components/FilterBar';
import { useLedgerFilter } from '@dunari/core/sync/ledgerFilter';

export function LedgerFilters() {
  const { filter, setFilter } = useLedgerFilter();
  return <FilterBar filter={filter} onFilter={setFilter} />;
}
