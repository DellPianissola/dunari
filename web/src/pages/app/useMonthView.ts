import { goalsOfMonth } from '@dunari/core/lib/goals';
import {
  byCategory,
  byMember,
  carriedOver,
  monthEntries,
  monthSummary,
  nextDue,
  yearRows,
} from '@dunari/core/lib/ledger';
import { monthNumber, type YearMonth, yearOf } from '@dunari/core/lib/month';
import {
  countedOpening,
  featuredObjective,
  objectiveRows,
} from '@dunari/core/lib/objectives';
import {
  byPaymentMethod,
  dueExpenses,
  methodLabel,
} from '@dunari/core/lib/paymentMethods';
import { useFilteredSpace } from '@dunari/core/sync/ledgerFilter';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { colorOf } from '../../components/CategoryIcon';
import { categoryColor } from '../../theme';

interface Share<Item> {
  item: Item;
  cents: number;
  percent: number;
}

function slices<Item extends { id: string; name: string }>(
  shares: Share<Item>[],
  color: (item: Item) => string,
  name: (item: Item) => string = (item) => item.name,
) {
  return shares.map(({ item, cents, percent }) => ({
    key: item.id,
    name: name(item),
    color: color(item),
    cents,
    percent,
  }));
}

export function useMonthView(month: YearMonth) {
  const filtered = useFilteredSpace();
  const { space, categories, expenses, incomes, filtering, filteringIncomes } =
    filtered;
  const ledger = useSpace();
  const entries = monthEntries(expenses, month);
  const rows = yearRows(
    expenses,
    incomes,
    yearOf(month),
    countedOpening(filtered),
  );
  const position = monthNumber(month) - 1;
  const carried = carriedOver(expenses, month);

  return {
    space,
    incomes,
    filtering,
    filteringIncomes,
    goals: goalsOfMonth(ledger, month),
    featured: featuredObjective(
      objectiveRows(ledger.objectives, ledger.deposits),
    ),
    entries,
    summary: monthSummary(expenses, incomes, month),
    rows,
    position,
    accumulatedCents: rows[position].accumulatedCents,
    due: nextDue(dueExpenses(expenses, ledger.paymentMethods), new Date()),
    carried,
    carriedCents: carried.reduce((total, entry) => total + entry.cents, 0),
    categoryRows: slices(byCategory(entries, categories), colorOf),
    paidWithRows: slices(
      byPaymentMethod(entries, ledger.paymentMethods),
      colorOf,
      (method) => methodLabel(method, space.members),
    ),
    memberRows: slices(byMember(entries, space.members), (member) =>
      categoryColor(member.color),
    ),
  };
}
