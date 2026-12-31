import type {
  CategoryView,
  ExpenseFields,
  IncomeFields,
  PaymentMethodView,
} from '@dunari/contracts/ledger';
import { offeredCategories } from './categories';
import {
  buildExpense,
  buildIncome,
  emptyExpenseForm,
  ENTRY_TEXTS,
  type ExpenseFormValues,
} from './entryForms';
import { BULK_LIMITS, LEDGER_LIMITS } from './limits';
import { formatAmount, formatCents, parseCents } from './money';
import type { YearMonth } from './month';
import { counted, plainText } from './text';

export const BULK_TEXTS = {
  title: 'Novo lançamento',
  side: 'Tipo',
  name: 'Nome',
  amount: 'Valor',
  category: 'Categoria',
  day: ENTRY_TEXTS.spentDay,
  kind: 'Pagamento',
  installments: 'Parcelas',
  spentBy: 'Quem',
  paidWith: 'Pago com',
  statement: 'Compra depois do fechamento do cartão entra no mês seguinte.',
  removeRow: 'Remover linha',
  confirmShort: 'Excluir?',
  addRow: 'Adicionar lançamento',
  addShort: 'Outro',
  plan: 'Parcelado leva o valor total. Já começou? Escreva 3/10 para lançar a partir da parcela 3.',
  save: 'Lançar',
  leaveHint: 'Fechar agora perde o que foi digitado.',
  leave: 'Descartar',
  stay: 'Continuar',
  nothing: 'Preencha ao menos um lançamento',
  fix: 'Corrija as linhas marcadas',
  pickCategory: 'Escolher',
  blank: '–',
  row: (position: number) => `linha ${position}`,
  full: `Até ${BULK_LIMITS.maxRows} lançamentos por vez`,
} as const;

export type BulkSide = 'expense' | 'income';

export const SIDE_OPTIONS: { value: BulkSide; label: string }[] = [
  { value: 'expense', label: 'Gasto' },
  { value: 'income', label: 'Entrada' },
];

export interface BulkRow extends ExpenseFormValues {
  key: string;
  side: BulkSide;
  month?: YearMonth;
}

interface SideTotal {
  count: number;
  cents: number;
}

export interface BulkBuild {
  entries: ExpenseFields[];
  incomes: IncomeFields[];
  missing: Record<string, string>;
  sides: Record<BulkSide, SideTotal>;
  filled: number;
  moved: boolean;
}

export function emptyBulkRow(key: string, previous?: BulkRow): BulkRow {
  return {
    ...emptyExpenseForm(),
    spentBy: previous?.spentBy ?? emptyExpenseForm().spentBy,
    categoryId: previous?.categoryId ?? null,
    paidWithId: previous?.paidWithId ?? null,
    day: previous?.day ?? '',
    side: previous?.side ?? 'expense',
    key,
  };
}

export function isBlankRow(row: BulkRow): boolean {
  return row.amount.trim() === '' && row.name.trim() === '';
}

export function isFull(rows: BulkRow[]): boolean {
  return rows.length >= BULK_LIMITS.maxRows;
}

export function addRow(
  rows: BulkRow[],
  newKey: () => string,
  side: BulkSide = rows.at(-1)?.side ?? 'expense',
): BulkRow[] {
  if (isFull(rows)) return rows;
  const previous = rows.filter((row) => row.side === side).at(-1);
  return [...rows, { ...emptyBulkRow(newKey(), previous), side }];
}

export function withSide(
  rows: BulkRow[],
  side: BulkSide,
  newKey: () => string,
): BulkRow[] {
  return rows.some((row) => row.side === side)
    ? rows
    : addRow(rows, newKey, side);
}

export function changeRow(
  rows: BulkRow[],
  key: string,
  patch: Partial<BulkRow>,
): BulkRow[] {
  const at = rows.findIndex((row) => row.key === key);
  if (at < 0) return rows;
  const { day } = rows[at];
  const follows = (row: BulkRow) => isBlankRow(row) && row.day === day;
  const stop = rows.findIndex((row, index) => index > at && !follows(row));
  const end = stop < 0 ? rows.length : stop;
  return rows.map((row, index) => {
    if (index === at) {
      const { month, ...next } = { ...row, ...patch };
      return isBlankRow(next) ? next : { ...next, month };
    }
    return patch.day !== undefined && index > at && index < end
      ? { ...row, day: patch.day }
      : row;
  });
}

export function pasteInto(
  rows: BulkRow[],
  index: number,
  pasted: BulkRow[],
): BulkRow[] {
  return [
    ...rows.slice(0, index),
    ...(isBlankRow(rows[index]) ? [] : [rows[index]]),
    ...pasted,
    ...rows.slice(index + 1),
  ].slice(0, BULK_LIMITS.maxRows);
}

export function removeRow(
  rows: BulkRow[],
  key: string,
  newKey: () => string,
): BulkRow[] {
  const kept = rows.filter((row) => row.key !== key);
  return kept.length > 0 ? kept : [emptyBulkRow(newKey())];
}

const RUNNING_PLAN = /^(\d+)\s*\/\s*(\d+)$/;

function withPlan(row: BulkRow): BulkRow {
  const running = RUNNING_PLAN.exec(row.installments.trim());
  return running
    ? { ...row, firstInstallment: running[1], installments: running[2] }
    : row;
}

export function buildBulk(
  rows: BulkRow[],
  month: YearMonth,
  methods: PaymentMethodView[] = [],
): BulkBuild {
  const build: BulkBuild = {
    entries: [],
    incomes: [],
    missing: {},
    sides: {
      expense: { count: 0, cents: 0 },
      income: { count: 0, cents: 0 },
    },
    filled: 0,
    moved: false,
  };
  for (const row of rows) {
    if (isBlankRow(row)) continue;
    build.filled += 1;
    build.sides[row.side].count += 1;
    build.sides[row.side].cents += parseCents(row.amount) ?? 0;
    if (row.side === 'income') {
      const built = buildIncome(
        { ...row, memberId: row.spentBy },
        row.month ?? month,
      );
      if ('missing' in built) build.missing[row.key] = built.missing;
      else build.incomes.push(built.fields);
      continue;
    }
    const own = row.month ?? month;
    const built = buildExpense(withPlan(row), own, null, methods);
    if ('missing' in built) {
      build.missing[row.key] = built.missing;
    } else {
      build.entries.push(built.fields);
      build.moved ||= built.fields.startMonth !== own;
    }
  }
  return build;
}

export function bulkStatus(build: BulkBuild): string | null {
  if (Object.keys(build.missing).length > 0) return BULK_TEXTS.fix;
  return build.filled === 0 ? BULK_TEXTS.nothing : null;
}

const SIDE_NOUNS: Record<BulkSide, [string, string]> = {
  expense: ['gasto', 'gastos'],
  income: ['entrada', 'entradas'],
};

export const sideCount = (side: BulkSide, count: number): string =>
  counted(count, ...SIDE_NOUNS[side]);

export function bulkSummary(build: BulkBuild): string {
  const [only, other] = usedSides(build);
  return other || !only
    ? counted(build.filled, 'lançamento', 'lançamentos')
    : sideCount(only, build.sides[only].count);
}

export const bulkSaveLabel = (build: BulkBuild): string =>
  build.filled > 0
    ? `${BULK_TEXTS.save} ${bulkSummary(build)}`
    : BULK_TEXTS.save;

export const usedSides = ({ sides }: BulkBuild): BulkSide[] =>
  SIDE_OPTIONS.map(({ value }) => value).filter(
    (side) => sides[side].count > 0,
  );

export function bulkTotals(build: BulkBuild): string {
  return usedSides(build)
    .map(
      (side) =>
        `${sideCount(side, build.sides[side].count)} · ${formatCents(build.sides[side].cents)}`,
    )
    .join(' · ');
}

const isDay = (cell: string): boolean => {
  const { min, max } = LEDGER_LIMITS.day;
  return /^\d{1,2}$/.test(cell) && Number(cell) >= min && Number(cell) <= max;
};

const DATE = /^(\d{1,2})\/(\d{1,2})(\/\d{2,4})?$/;
const WRITTEN_AS_MONEY = /[.,]\d{1,2}$|^R\$/;

function isRunningPlan(cell: string): boolean {
  const [, current, total] = RUNNING_PLAN.exec(cell) ?? [];
  const { min, max } = LEDGER_LIMITS.installments;
  return (
    Number(current) >= 1 &&
    Number(current) <= Number(total) &&
    Number(total) >= min &&
    Number(total) <= max
  );
}

function dayOfDate(cell: string): string | null {
  const [, day, month, year] = DATE.exec(cell) ?? [];
  if (!isDay(day ?? '') || (!year && isRunningPlan(cell))) return null;
  return Number(month) >= 1 && Number(month) <= 12 ? String(Number(day)) : null;
}

function pastedRow(
  cells: string[],
  categories: CategoryView[],
  key: string,
): BulkRow | null {
  const filled = cells.map((cell) => cell.trim()).filter(Boolean);
  const category = (cell: string) =>
    categories.find((item) => plainText(item.name) === plainText(cell));
  const numbers = filled
    .map((cell, at) => ({ cell, at }))
    .filter(({ cell }) => parseCents(cell) !== null)
    .reverse();
  const value =
    numbers.find(({ cell }) => WRITTEN_AS_MONEY.test(cell)) ??
    numbers.find(({ cell }) => !isDay(cell)) ??
    numbers[0];
  const plan = filled.find(
    (cell) => dayOfDate(cell) === null && isRunningPlan(cell),
  );
  const texts = filled.filter(
    (cell) =>
      parseCents(cell) === null && cell !== plan && dayOfDate(cell) === null,
  );
  const name = texts.find((cell) => !category(cell)) ?? texts[0];
  if (!value || !name) return null;
  const day =
    filled.map(dayOfDate).find((found) => found !== null) ??
    filled.find((cell, at) => at !== value.at && isDay(cell));
  return {
    ...emptyBulkRow(key),
    name: name.slice(0, LEDGER_LIMITS.nameMaxLength),
    amount: formatAmount(parseCents(value.cell) ?? 0),
    categoryId: filled.map(category).find(Boolean)?.id ?? null,
    day: day ?? '',
    ...(plan ? { kind: 'INSTALLMENT' as const, installments: plan } : {}),
  };
}

export function rowsFromPaste(
  text: string,
  categories: CategoryView[],
  newKey: () => string,
): BulkRow[] | null {
  const lines = text
    .split(/\r?\n/)
    .filter((line) => line.trim() !== '')
    .slice(0, BULK_LIMITS.maxRows);
  if (lines.length < 2 && !text.includes('\t')) return null;
  const offered = offeredCategories(categories, null);
  const rows = lines
    .map((line) => pastedRow(line.split('\t'), offered, newKey()))
    .filter((row) => row !== null);
  return rows.length > 0 ? rows : null;
}
