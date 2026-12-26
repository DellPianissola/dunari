import type {
  CategoryView,
  ExpenseKind,
  ExpenseView,
} from '@dunari/contracts/ledger';
import { categoryOf } from './categories';
import { type MonthEntry, monthEntries } from './ledger';
import { addMonths, type YearMonth } from './month';
import { plainText } from './text';

export const ENTRY_ORDERS = [
  { value: 'DAY', label: 'Primeiros dias' },
  { value: 'LATEST', label: 'Últimos dias' },
  { value: 'BIGGEST', label: 'Maior valor' },
  { value: 'SMALLEST', label: 'Menor valor' },
  { value: 'NAME', label: 'Nome' },
  { value: 'CATEGORY', label: 'Categoria' },
] as const;

export type EntryOrder = (typeof ENTRY_ORDERS)[number]['value'];

export const DEFAULT_ENTRY_ORDER: EntryOrder = 'DAY';

export const ENTRY_ORDER_TEXTS = { order: 'Ordenar por' } as const;

const GROUPS = [
  { kind: 'RECURRING', label: 'Todo mês' },
  { kind: 'INSTALLMENT', label: 'Parcelas' },
  { kind: 'ONE_OFF', label: 'Só deste mês' },
] as const satisfies readonly { kind: ExpenseKind; label: string }[];

export interface EntryGroup {
  kind: ExpenseKind;
  label: string;
  entries: MonthEntry[];
  cents: number;
}

export function entryOrderLabel(order: EntryOrder): string {
  return ENTRY_ORDERS.find(({ value }) => value === order)?.label ?? '';
}

type Compare = (a: MonthEntry, b: MonthEntry) => number;

function comparing(order: EntryOrder, categories: CategoryView[]): Compare {
  const category = (entry: MonthEntry) =>
    categoryOf(categories, entry.expense.categoryId)?.name ?? '';
  const orders: Record<EntryOrder, Compare> = {
    DAY: () => 0,
    LATEST: (a, b) => (b.expense.day ?? 0) - (a.expense.day ?? 0),
    BIGGEST: (a, b) => b.cents - a.cents,
    SMALLEST: (a, b) => a.cents - b.cents,
    NAME: (a, b) => a.expense.name.localeCompare(b.expense.name, 'pt-BR'),
    CATEGORY: (a, b) => category(a).localeCompare(category(b), 'pt-BR'),
  };
  return orders[order];
}

const isUndated = ({ kind, day }: ExpenseView) =>
  kind === 'ONE_OFF' && day === null;
const identity = ({ name, categoryId }: ExpenseView) =>
  `${categoryId}:${plainText(name)}`;

function groupKind(
  expenses: ExpenseView[],
  month: YearMonth,
): (expense: ExpenseView) => ExpenseKind {
  const around = [addMonths(month, -1), addMonths(month, 1)];
  const repeated = new Set(
    expenses
      .filter(
        (expense) =>
          !expense.deleted &&
          isUndated(expense) &&
          around.includes(expense.startMonth),
      )
      .map(identity),
  );
  return (expense) =>
    isUndated(expense) && repeated.has(identity(expense))
      ? 'RECURRING'
      : expense.kind;
}

interface Listing {
  shown: ExpenseView[];
  all: ExpenseView[];
  month: YearMonth;
  order: EntryOrder;
  categories: CategoryView[];
}

export function entryGroups({
  shown,
  all,
  month,
  order,
  categories,
}: Listing): EntryGroup[] {
  const kindOf = groupKind(all, month);
  const sorted = monthEntries(shown, month).sort(comparing(order, categories));
  return GROUPS.map(({ kind, label }) => {
    const entries = sorted.filter((entry) => kindOf(entry.expense) === kind);
    const cents = entries.reduce((total, entry) => total + entry.cents, 0);
    return { kind, label, entries, cents };
  }).filter((group) => group.entries.length > 0);
}
