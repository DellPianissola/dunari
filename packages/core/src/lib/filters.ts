import type {
  CategoryView,
  ExpenseKind,
  ExpenseView,
  IncomeView,
  PaymentMethodView,
} from '@dunari/contracts/ledger';
import type { SpaceMemberView } from '@dunari/contracts/spaces';
import { spenderIdOf, spenderOptions } from './ledger';
import { SCREEN_TEXTS } from './screens';
import { plainText } from './text';

export interface LedgerFilter {
  name: string;
  kinds: ExpenseKind[];
  categoryIds: string[];
  paidWithIds: string[];
  spenderIds: string[];
}

export interface Ledger {
  expenses: ExpenseView[];
  incomes: IncomeView[];
}

export const NO_FILTER: LedgerFilter = {
  name: '',
  kinds: [],
  categoryIds: [],
  paidWithIds: [],
  spenderIds: [],
};

export const FILTER_TEXTS = {
  search: 'Buscar por nome',
  searchHint: 'Buscar',
  kind: 'Pagamento',
  category: 'Categoria',
  paidWith: 'Pago com',
  spender: 'Pessoa',
  clear: 'Limpar filtros',
  clearSearch: 'Limpar busca',
  filters: 'Filtros',
  noExpenses: 'Nenhum gasto com estes filtros.',
  noIncomes: 'Nenhuma entrada com estes filtros.',
} as const;

const picked = <T>(list: T[], value: T): boolean =>
  list.length === 0 || list.includes(value);

export function pickedCount(filter: LedgerFilter): number {
  return (
    filter.kinds.length +
    filter.categoryIds.length +
    filter.paidWithIds.length +
    filter.spenderIds.length
  );
}

export function filtersLabel(filter: LedgerFilter): string {
  const count = pickedCount(filter);
  if (count === 0) return FILTER_TEXTS.filters;
  return `${FILTER_TEXTS.filters}, ${count} ${count === 1 ? 'ativo' : 'ativos'}`;
}

export function reachesIncomes(filter: LedgerFilter): boolean {
  return filter.name.trim().length > 0 || filter.spenderIds.length > 0;
}

export function isFiltering(filter: LedgerFilter): boolean {
  return reachesIncomes(filter) || pickedCount(filter) > 0;
}

export function prunedFilter(
  filter: LedgerFilter,
  categories: CategoryView[],
  members: SpaceMemberView[],
  methods: PaymentMethodView[] = [],
): LedgerFilter {
  const spenders = spenderOptions(members).map((option) => option.value);
  const categoryIds = filter.categoryIds.filter((id) =>
    categories.some((category) => category.id === id && !category.deleted),
  );
  const spenderIds = filter.spenderIds.filter((id) => spenders.includes(id));
  const paidWithIds = filter.paidWithIds.filter((id) =>
    methods.some((method) => method.id === id && !method.deleted),
  );
  const kept =
    categoryIds.length === filter.categoryIds.length &&
    paidWithIds.length === filter.paidWithIds.length &&
    spenderIds.length === filter.spenderIds.length;
  return kept ? filter : { ...filter, categoryIds, paidWithIds, spenderIds };
}

export function filterLedger<T extends Ledger>(
  ledger: T,
  filter: LedgerFilter,
  members: SpaceMemberView[],
): T {
  if (!isFiltering(filter)) return ledger;
  const wanted = plainText(filter.name);
  const named = (item: { name: string }) =>
    plainText(item.name).includes(wanted);
  const owned = (id: string | null) =>
    picked(filter.spenderIds, spenderIdOf(members, id));

  return {
    ...ledger,
    expenses: ledger.expenses.filter(
      (expense) =>
        named(expense) &&
        picked(filter.kinds, expense.kind) &&
        picked(filter.categoryIds, expense.categoryId) &&
        (filter.paidWithIds.length === 0 ||
          filter.paidWithIds.includes(expense.paidWithId ?? '')) &&
        owned(expense.spentById),
    ),
    incomes: reachesIncomes(filter)
      ? ledger.incomes.filter(
          (income) => named(income) && owned(income.memberId),
        )
      : ledger.incomes,
  };
}

export function emptyText(
  list: 'expenses' | 'incomes',
  filtering: boolean,
): string {
  if (list === 'expenses') {
    return filtering ? FILTER_TEXTS.noExpenses : SCREEN_TEXTS.noExpenses;
  }
  return filtering ? FILTER_TEXTS.noIncomes : SCREEN_TEXTS.noIncomes;
}
