import { DAY_MS } from '../constants';
import type {
  CategoryView,
  ExpenseView,
  IncomeView,
  OpeningBalanceFields,
  PaymentMethodView,
} from '@dunari/contracts/ledger';
import type { SpaceMemberView, SpaceView } from '@dunari/contracts/spaces';
import { categoryOf, type PaletteColor } from './categories';
import { percents } from './money';
import {
  addMonths,
  dayIn,
  monthNumber,
  monthOf,
  monthsBetween,
  monthsOfYear,
  shortDate,
  type YearMonth,
  yearOf,
} from './month';
import { compareText } from './text';

export interface Installment {
  current: number;
  total: number;
}

export interface MonthEntry {
  expense: ExpenseView;
  cents: number;
  installment: Installment | null;
}

export interface MonthSummary {
  incomeCents: number;
  expenseCents: number;
  balanceCents: number;
}

export interface Share<T> {
  item: T;
  cents: number;
  percent: number;
}

export interface YearRow extends MonthSummary {
  month: YearMonth;
  accumulatedCents: number;
}

export interface DueEntry extends MonthEntry {
  month: YearMonth;
  day: number;
  inDays: number;
}

export const EVERYONE = 'everyone';
export const FORMER_MEMBER = 'former-member';
export const BIGGEST_ENTRIES = 5;
export const NO_DAY = '·';
export const SPENDER_COLORS = [
  'copper',
  'sand',
  'teal',
  'plum',
  'sky',
] as const satisfies readonly PaletteColor[];

export const LEDGER_TEXTS = {
  both: 'Os dois',
  everyone: 'Todos',
  formerMember: 'Ex-membro',
  oneOff: 'À vista',
  installment: 'Parcelado',
  recurring: 'Todo mês',
  dueToday: 'Vence hoje',
  dueTomorrow: 'Vence amanhã',
} as const;

export function installmentCents(
  totalCents: number,
  installments: number,
  current: number,
): number {
  const base = Math.floor(totalCents / installments);
  const remainder = totalCents - base * installments;
  return current <= remainder ? base + 1 : base;
}

export function installmentIn(
  expense: ExpenseView,
  month: YearMonth,
): Installment | null {
  if (expense.kind !== 'INSTALLMENT' || !expense.installments) return null;
  const elapsed = monthsBetween(expense.startMonth, month);
  const current = (expense.firstInstallment ?? 1) + elapsed;
  return elapsed >= 0 && current <= expense.installments
    ? { current, total: expense.installments }
    : null;
}

export function weightIn(expense: ExpenseView, month: YearMonth): number {
  if (expense.deleted) return 0;
  switch (expense.kind) {
    case 'ONE_OFF':
      return month === expense.startMonth ? expense.totalCents : 0;
    case 'INSTALLMENT': {
      const installment = installmentIn(expense, month);
      return installment
        ? installmentCents(
            expense.totalCents,
            installment.total,
            installment.current,
          )
        : 0;
    }
    case 'RECURRING':
      return month >= expense.startMonth &&
        (expense.endMonth === null || month <= expense.endMonth)
        ? expense.totalCents
        : 0;
  }
}

const entriesByMonth = new WeakMap<
  ExpenseView[],
  Map<YearMonth, MonthEntry[]>
>();

function entriesIn(expenses: ExpenseView[], month: YearMonth): MonthEntry[] {
  return expenses
    .map((expense) => ({
      expense,
      cents: weightIn(expense, month),
      installment: installmentIn(expense, month),
    }))
    .filter((entry) => entry.cents > 0)
    .sort(
      (a, b) =>
        (a.expense.day ?? 32) - (b.expense.day ?? 32) ||
        compareText(a.expense.name, b.expense.name),
    );
}

export function monthEntries(
  expenses: ExpenseView[],
  month: YearMonth,
): MonthEntry[] {
  const months = entriesByMonth.get(expenses) ?? new Map();
  entriesByMonth.set(expenses, months);
  const entries = months.get(month) ?? entriesIn(expenses, month);
  months.set(month, entries);
  return [...entries];
}

export function monthIncomes(
  incomes: IncomeView[],
  month: YearMonth,
): IncomeView[] {
  return incomes.filter((income) => !income.deleted && income.month === month);
}

const sum = (values: number[]): number =>
  values.reduce((total, value) => total + value, 0);

export function monthSummary(
  expenses: ExpenseView[],
  incomes: IncomeView[],
  month: YearMonth,
): MonthSummary {
  const incomeCents = sum(
    monthIncomes(incomes, month).map((income) => income.amountCents),
  );
  const expenseCents = sum(expenses.map((expense) => weightIn(expense, month)));
  return {
    incomeCents,
    expenseCents,
    balanceCents: incomeCents - expenseCents,
  };
}

export function shares<T>(
  entries: MonthEntry[],
  items: T[],
  owns: (item: T, entry: MonthEntry) => boolean,
): Share<T>[] {
  const rows = items
    .map((item) => ({
      item,
      cents: sum(
        entries
          .filter((entry) => owns(item, entry))
          .map((entry) => entry.cents),
      ),
    }))
    .filter((row) => row.cents > 0)
    .sort((a, b) => b.cents - a.cents);
  const parts = percents(rows.map((row) => row.cents));
  return rows.map((row, index) => ({ ...row, percent: parts[index] }));
}

export function inPlace<T extends { id: string }>(
  items: T[],
  shares: Share<T>[],
): Share<T>[] {
  return items.map(
    (item) =>
      shares.find((share) => share.item.id === item.id) ?? {
        item,
        cents: 0,
        percent: 0,
      },
  );
}

export function byCategory(
  entries: MonthEntry[],
  categories: CategoryView[],
): Share<CategoryView>[] {
  return shares(
    entries,
    categories,
    (category, entry) => entry.expense.categoryId === category.id,
  );
}

export interface Spender {
  id: string;
  name: string;
}

export interface ColoredSpender extends Spender {
  color: PaletteColor;
}

export interface SpenderOption {
  value: string;
  label: string;
}

export function activeMembers(members: SpaceMemberView[]): SpaceMemberView[] {
  return members.filter((member) => member.active);
}

export function isShared(space: Pick<SpaceView, 'members'>): boolean {
  return activeMembers(space.members).length > 1;
}

export function spendersOf(members: SpaceMemberView[]): Spender[] {
  const active = activeMembers(members);
  return [
    ...active.map((member) => ({ id: member.userId, name: member.name })),
    {
      id: EVERYONE,
      name: active.length === 2 ? LEDGER_TEXTS.both : LEDGER_TEXTS.everyone,
    },
  ];
}

export function spenderOptions(members: SpaceMemberView[]): SpenderOption[] {
  return spendersOf(members).map(({ id, name }) => ({
    value: id,
    label: name,
  }));
}

function creditedSpenders(members: SpaceMemberView[]): Spender[] {
  return [
    ...spendersOf(members),
    { id: FORMER_MEMBER, name: LEDGER_TEXTS.formerMember },
  ];
}

export function spenderIdOf(
  members: SpaceMemberView[],
  id: string | null,
): string {
  if (id === null) return EVERYONE;
  return activeMembers(members).some((member) => member.userId === id)
    ? id
    : FORMER_MEMBER;
}

export function spenderName(
  members: SpaceMemberView[],
  id: string | null,
): string {
  const key = spenderIdOf(members, id);
  return (
    creditedSpenders(members).find((spender) => spender.id === key)?.name ??
    LEDGER_TEXTS.formerMember
  );
}

export function coloredSpenders(members: SpaceMemberView[]): ColoredSpender[] {
  return creditedSpenders(members).map((spender, index) => ({
    ...spender,
    color: SPENDER_COLORS[index % SPENDER_COLORS.length],
  }));
}

export function byMember(
  entries: MonthEntry[],
  members: SpaceMemberView[],
): Share<ColoredSpender>[] {
  return shares(
    entries,
    coloredSpenders(members),
    (spender, entry) =>
      spenderIdOf(members, entry.expense.spentById) === spender.id,
  );
}

export function biggestEntries(
  entries: MonthEntry[],
  count: number = BIGGEST_ENTRIES,
): MonthEntry[] {
  return [...entries].sort((a, b) => b.cents - a.cents).slice(0, count);
}

function firstMonth(
  expenses: ExpenseView[],
  incomes: IncomeView[],
): YearMonth | null {
  const months = [
    ...expenses.filter((e) => !e.deleted).map((e) => e.startMonth),
    ...incomes.filter((i) => !i.deleted).map((i) => i.month),
  ];
  return months.length ? months.reduce((a, b) => (a < b ? a : b)) : null;
}

export function yearRows(
  expenses: ExpenseView[],
  incomes: IncomeView[],
  year: number,
  opening: OpeningBalanceFields | null = null,
): YearRow[] {
  const months = monthsOfYear(year);
  let accumulatedCents = accumulatedUntil(
    expenses,
    incomes,
    addMonths(months[0], -1),
    opening,
  );
  return months.map((month) => {
    const summary = monthSummary(expenses, incomes, month);
    if (month === opening?.month) accumulatedCents = opening.amountCents;
    accumulatedCents += summary.balanceCents;
    return { month, ...summary, accumulatedCents };
  });
}

export function yearTotals(rows: YearRow[]): MonthSummary {
  return {
    incomeCents: sum(rows.map((row) => row.incomeCents)),
    expenseCents: sum(rows.map((row) => row.expenseCents)),
    balanceCents: sum(rows.map((row) => row.balanceCents)),
  };
}

export function accumulatedUntil(
  expenses: ExpenseView[],
  incomes: IncomeView[],
  month: YearMonth,
  opening: OpeningBalanceFields | null = null,
): number {
  const counts = opening !== null && opening.month <= month;
  const start = counts ? opening.month : firstMonth(expenses, incomes);
  if (start === null) return 0;
  let total = counts ? opening.amountCents : 0;
  for (let current = start; current <= month; current = addMonths(current, 1)) {
    total += monthSummary(expenses, incomes, current).balanceCents;
  }
  return total;
}

export function carriedOver(
  expenses: ExpenseView[],
  month: YearMonth,
): MonthEntry[] {
  const next = addMonths(month, 1);
  return monthEntries(expenses, month).filter(
    (entry) =>
      entry.expense.kind !== 'ONE_OFF' && weightIn(entry.expense, next) > 0,
  );
}

export function nextDue(expenses: ExpenseView[], today: Date): DueEntry | null {
  const start = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  );
  const thisMonth = monthOf(start);
  const candidates = [thisMonth, addMonths(thisMonth, 1)].flatMap((month) =>
    monthEntries(expenses, month)
      .filter(
        (entry) =>
          entry.expense.kind !== 'ONE_OFF' && entry.expense.day !== null,
      )
      .map((entry) => {
        const day = dayIn(month, entry.expense.day as number);
        const due = new Date(yearOf(month), monthNumber(month) - 1, day);
        const inDays = Math.round((due.getTime() - start.getTime()) / DAY_MS);
        return { ...entry, month, day, inDays };
      }),
  );
  return (
    candidates
      .filter((entry) => entry.inDays >= 0)
      .sort((a, b) => a.inDays - b.inDays)[0] ?? null
  );
}

export function dueLabel(inDays: number): string {
  if (inDays === 0) return LEDGER_TEXTS.dueToday;
  return inDays === 1 ? LEDGER_TEXTS.dueTomorrow : `Vence em ${inDays} dias`;
}

export function dueCaption(due: DueEntry): string {
  return `${dueLabel(due.inDays)} (${shortDate(due.month, due.day)})`;
}

export function entryCaption(entry: MonthEntry): string {
  if (entry.installment) {
    return `Parcela ${entry.installment.current} de ${entry.installment.total}`;
  }
  return entry.expense.kind === 'RECURRING'
    ? LEDGER_TEXTS.recurring
    : LEDGER_TEXTS.oneOff;
}

export function entryDay(entry: MonthEntry, month: YearMonth): string {
  const { day } = entry.expense;
  return day === null ? NO_DAY : String(dayIn(month, day)).padStart(2, '0');
}

export interface EntryLists {
  categories: CategoryView[];
  paymentMethods: PaymentMethodView[];
}

export function entryDetails(
  entry: MonthEntry,
  { categories, paymentMethods }: EntryLists,
  space: Pick<SpaceView, 'members'>,
  { grouped = false }: { grouped?: boolean } = {},
): string {
  return [
    categoryOf(categories, entry.expense.categoryId)?.name,
    grouped && !entry.installment ? null : entryCaption(entry),
    paymentMethods.find((method) => method.id === entry.expense.paidWithId)
      ?.name,
    isShared(space)
      ? spenderName(space.members, entry.expense.spentById)
      : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

export function incomeCaption(
  income: IncomeView,
  space: Pick<SpaceView, 'members'>,
): string | null {
  return isShared(space) ? spenderName(space.members, income.memberId) : null;
}
