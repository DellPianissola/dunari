import type { CategoryView, ExpenseView } from '@dunari/contracts/ledger';
import { type BulkRow, emptyBulkRow, isBlankRow } from './bulkEntries';
import { offeredCategories } from './categories';
import { monthEntries } from './ledger';
import { BULK_LIMITS, LEDGER_LIMITS } from './limits';
import { formatAmount } from './money';
import {
  addMonths,
  lastDay,
  monthsBetween,
  YEAR_RANGE,
  type YearMonth,
} from './month';
import { counted, plainText } from './text';

export const STATEMENT_TEXTS = {
  open: 'Importar extrato',
  hint: 'Arquivo OFX ou CSV do banco ou do cartão. Ele é lido aqui e não sai do aparelho. Só entram os gastos do mês aberto, para você revisar antes de lançar.',
  unreadable: 'Não achei lançamentos nesse arquivo',
  tooBig: 'Arquivo grande demais',
} as const;

export interface StatementLine {
  month: YearMonth;
  day: number;
  cents: number;
  memo: string;
}

function dateOf(text: string): Pick<StatementLine, 'month' | 'day'> | null {
  const clean = text.trim();
  const iso = /^(\d{4})[-/]?(\d{2})[-/]?(\d{2})/.exec(clean);
  const local = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})(?:[ T].*)?$/.exec(
    clean,
  );
  const [year, month, day] = iso
    ? [iso[1], iso[2], iso[3]].map(Number)
    : local
      ? [
          Number(local[3].length === 2 ? `20${local[3]}` : local[3]),
          Number(local[2]),
          Number(local[1]),
        ]
      : [];
  if (!year || year < YEAR_RANGE.min || year > YEAR_RANGE.max) return null;
  if (month < 1 || month > 12) return null;
  const yearMonth = `${year}-${String(month).padStart(2, '0')}`;
  return day >= 1 && day <= lastDay(yearMonth)
    ? { month: yearMonth, day }
    : null;
}

function centsOf(text: string): number | null {
  const clean = text.replace(/R\$|\s/g, '').replace('−', '-');
  const match = /^(\(?)([+-]?)(\d[\d.,]*)(-?)(\)?)$/.exec(clean);
  if (!match) return null;
  const [, opened, sign, digits, trailing, closed] = match;
  if ((opened === '(') !== (closed === ')')) return null;
  const negative = sign === '-' || trailing === '-' || opened === '(';
  const comma = digits.lastIndexOf(',');
  const dot = digits.lastIndexOf('.');
  const thousandsDot = comma < 0 && /^\d{1,3}(\.\d{3})+$/.test(digits);
  const at = thousandsDot ? -1 : Math.max(comma, dot);
  const whole = (at < 0 ? digits : digits.slice(0, at)).replace(/[.,]/g, '');
  const fraction = at < 0 ? '' : digits.slice(at + 1);
  if (!/^\d+$/.test(whole) || !/^\d{0,2}$/.test(fraction)) return null;
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  if (cents === 0 || cents > LEDGER_LIMITS.maxCents) return null;
  return negative ? -cents : cents;
}

const ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&apos;': "'",
};

const memoOf = (text: string) =>
  text
    .replace(/&(amp|lt|gt|quot|apos);/g, (entity) => ENTITIES[entity])
    .replace(/\s+/g, ' ')
    .trim();

export interface Statement {
  lines: StatementLine[];
  unread: number;
}

function gathered(found: (StatementLine | null)[]): Statement {
  const lines = found.filter((item) => item !== null);
  return { lines, unread: found.length - lines.length };
}

function line(date: string, amount: string, memo: string) {
  const when = dateOf(date);
  const cents = centsOf(amount);
  const name = memoOf(memo);
  return when && cents !== null && name ? { ...when, cents, memo: name } : null;
}

function readOfx(text: string): Statement {
  const tag = (block: string, name: string) =>
    new RegExp(`<${name}>([^<\\r\\n]*)`, 'i').exec(block)?.[1] ?? '';
  return gathered(
    text
      .split(/<STMTTRN>/i)
      .slice(1)
      .map((block) =>
        line(
          tag(block, 'DTPOSTED'),
          tag(block, 'TRNAMT'),
          tag(block, 'MEMO') || tag(block, 'NAME'),
        ),
      ),
  );
}

function cellsOf(row: string, separator: string): string[] {
  const cells: string[] = [];
  let cell = '';
  let quoted = false;
  for (let at = 0; at < row.length; at += 1) {
    const char = row[at];
    if (char === '"' && quoted && row[at + 1] === '"') {
      cell += '"';
      at += 1;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === separator && !quoted) {
      cells.push(cell);
      cell = '';
    } else {
      cell += char;
    }
  }
  return [...cells, cell];
}

const SEPARATORS = [';', ',', '\t'];
const DATE_HEAD = /^(data|date)/;
const AMOUNT_HEAD = /^(valor|amount|quantia)/;
const MEMO_HEAD =
  /^(descri|histor|lancamento|title|estabelecimento|memo|detalhe)/;

function readCsv(text: string): Statement {
  const rows = text.split(/\r?\n/).filter((row) => row.trim() !== '');
  for (const [at, head] of rows.entries()) {
    const separator = SEPARATORS.reduce((best, next) =>
      head.split(next).length > head.split(best).length ? next : best,
    );
    const heads = cellsOf(head, separator).map(plainText);
    const date = heads.findIndex((cell) => DATE_HEAD.test(cell));
    const amount = heads.findIndex((cell) => AMOUNT_HEAD.test(cell));
    if (date < 0 || amount < 0) continue;
    const named = heads.findIndex((cell) => MEMO_HEAD.test(cell));
    const memo =
      named >= 0
        ? named
        : heads.findIndex((_, index) => index !== date && index !== amount);
    const { lines, unread } = gathered(
      rows
        .slice(at + 1)
        .map((row) => cellsOf(row, separator))
        .map((cells) =>
          line(cells[date] ?? '', cells[amount] ?? '', cells[memo] ?? ''),
        ),
    );
    const spent = lines.filter(({ cents }) => cents < 0).length;
    return {
      unread,
      lines:
        spent * 2 >= lines.length
          ? lines
          : lines.map((found) => ({ ...found, cents: -found.cents })),
    };
  }
  return { lines: [], unread: 0 };
}

export function readStatement(text: string): Statement | null {
  const statement = /<STMTTRN>/i.test(text) ? readOfx(text) : readCsv(text);
  return statement.lines.length > 0 ? statement : null;
}

export interface StatementLeft {
  unread: number;
  otherMonth: number;
  incoming: number;
  repeated: number;
  over: number;
}

interface RowsInput {
  month: YearMonth;
  categories: CategoryView[];
  expenses: ExpenseView[];
  room: number;
  newKey: () => string;
  previous?: BulkRow;
}

const latestFirst = (a: ExpenseView, b: ExpenseView) =>
  monthsBetween(a.startMonth, b.startMonth) || (b.day ?? 0) - (a.day ?? 0);

function launchedIn(expenses: ExpenseView[], month: YearMonth): Set<string> {
  const next = addMonths(month, 1);
  const moved = monthEntries(expenses, next).filter(
    ({ expense }) => expense.afterClosing && expense.startMonth === next,
  );
  return new Set(
    [...monthEntries(expenses, month), ...moved].map(({ expense, cents }) =>
      [plainText(expense.name), cents, expense.day].join('|'),
    ),
  );
}

export function statementRows(
  { lines, unread }: Statement,
  { month, categories, expenses, room, newKey, previous }: RowsInput,
): { rows: BulkRow[]; left: StatementLeft } {
  const offered = new Set(
    offeredCategories(categories, null).map(({ id }) => id),
  );
  const known = new Map<string, string>();
  for (const expense of [...expenses].sort(latestFirst)) {
    const name = plainText(expense.name);
    if (
      !expense.deleted &&
      offered.has(expense.categoryId) &&
      !known.has(name)
    ) {
      known.set(name, expense.categoryId);
    }
  }
  const launched = launchedIn(expenses, month);
  const inMonth = lines.filter((found) => found.month === month);
  const spent = inMonth
    .filter(({ cents }) => cents < 0)
    .map(({ memo, cents, day }) => ({
      name: memo.slice(0, LEDGER_LIMITS.nameMaxLength).trim(),
      cents: -cents,
      day,
    }));
  const fresh = spent.filter(
    ({ name, cents, day }) =>
      !launched.has([plainText(name), cents, day].join('|')),
  );
  return {
    rows: fresh.slice(0, room).map(({ name, cents, day }) => ({
      ...emptyBulkRow(newKey(), previous),
      name,
      amount: formatAmount(cents),
      day: String(day),
      categoryId: known.get(plainText(name)) ?? null,
    })),
    left: {
      unread,
      otherMonth: lines.length - inMonth.length,
      incoming: inMonth.length - spent.length,
      repeated: spent.length - fresh.length,
      over: Math.max(0, fresh.length - room),
    },
  };
}

export function statementSummary(count: number, left: StatementLeft): string {
  const came =
    count === 0
      ? 'Nenhum gasto do extrato.'
      : `${counted(count, 'gasto', 'gastos')} do extrato.`;
  const out = [
    left.unread > 0 ? `${left.unread} que não deu para ler` : null,
    left.otherMonth > 0 ? `${left.otherMonth} de outro mês` : null,
    left.incoming > 0 ? counted(left.incoming, 'entrada', 'entradas') : null,
    left.repeated > 0
      ? `${left.repeated} já ${left.repeated === 1 ? 'lançado' : 'lançados'}`
      : null,
    left.over > 0 ? `${left.over} além do limite da grade` : null,
  ].filter(Boolean);
  return out.length > 0 ? `${came} De fora: ${out.join(', ')}.` : came;
}

interface ImportInput extends Omit<RowsInput, 'room' | 'previous'> {
  rows: BulkRow[];
}

export function importStatement(
  text: string,
  { rows, ...input }: ImportInput,
): { rows: BulkRow[] | null; note: string } {
  const statement = readStatement(text);
  if (!statement) return { rows: null, note: STATEMENT_TEXTS.unreadable };
  const filled = rows.filter((row) => !isBlankRow(row));
  const found = statementRows(statement, {
    ...input,
    room: BULK_LIMITS.maxRows - filled.length,
    previous: rows.at(-1),
  });
  return {
    rows: found.rows.length > 0 ? [...filled, ...found.rows] : null,
    note: statementSummary(found.rows.length, found.left),
  };
}
