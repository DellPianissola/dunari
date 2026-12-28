import type {
  CategoryView,
  ExpenseView,
  IncomeView,
} from '@dunari/contracts/ledger';
import {
  type BulkRow,
  emptyBulkRow,
  isBlankRow,
  SIDE_OPTIONS,
  sideCount,
} from './bulkEntries';
import { FALLBACK_CATEGORY, offeredCategories } from './categories';
import { monthEntries, monthIncomes } from './ledger';
import { DAY_MS } from '../constants';
import { decodeText } from './decodeText';
import { BULK_LIMITS, LEDGER_LIMITS, STATEMENT_LIMITS } from './limits';
import { wholeNumber } from './entryForms';
import { formatAmount, parseCents } from './money';
import {
  addMonths,
  lastDay,
  monthsBetween,
  YEAR_RANGE,
  type YearMonth,
} from './month';
import { EXCEL_EPOCH, type SheetCell } from './sheetRead';
import { plainText } from './text';
import { isZip, readWorkbook, WORKBOOK_LIMITS } from './workbook';

export const STATEMENT_TEXTS = {
  open: 'Importar extrato',
  hint: 'Arquivo Excel (.xlsx), OFX ou CSV do banco ou do cartão. Ele é lido aqui e não sai do aparelho. Os gastos e as entradas entram para você revisar antes de lançar, cada um no mês da própria data.',
  unreadable:
    'Não achei uma tabela com data e valor nesse arquivo. Exporte o extrato do banco em Excel (.xlsx), OFX ou CSV.',
  pdf: 'PDF não é lido. Exporte o extrato do banco em Excel (.xlsx), OFX ou CSV.',
  oldSheet:
    'Planilha .xls antiga não é lida. Salve como .xlsx ou exporte o extrato em OFX ou CSV.',
  unopened: 'Não deu para abrir esse arquivo',
  tooBig: 'Arquivo grande demais',
  flipped: 'Valor positivo foi lido como gasto, porque é a maioria no arquivo.',
} as const;

export interface StatementLine {
  month: YearMonth;
  day: number;
  cents: number;
  memo: string;
}

type Cell = SheetCell | undefined;
type When = Pick<StatementLine, 'month' | 'day'>;

const textOf = (cell: Cell): string =>
  cell === null || cell === undefined ? '' : String(cell);

function serialDate(serial: number): string {
  const date = new Date(EXCEL_EPOCH + Math.floor(serial) * DAY_MS);
  return Number.isFinite(date.getTime()) ? date.toISOString() : '';
}

function dateOf(cell: Cell): When | null {
  const clean = (
    typeof cell === 'number' ? serialDate(cell) : textOf(cell)
  ).trim();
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

function centsOf(cell: Cell): number | null {
  if (typeof cell === 'number') {
    const cents = Math.round(cell * 100);
    return cents !== 0 && Math.abs(cents) <= LEDGER_LIMITS.maxCents
      ? cents
      : null;
  }
  const clean = textOf(cell)
    .replace(/R\$|\s/g, '')
    .replace('−', '-');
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
  flipped?: boolean;
}

function gathered(found: (StatementLine | null)[]): Statement {
  const lines = found.filter((item) => item !== null);
  return { lines, unread: found.length - lines.length };
}

function line(date: Cell, amount: Cell, memo: Cell) {
  const when = dateOf(date);
  const cents = centsOf(amount);
  const name = memoOf(textOf(memo));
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

const BALANCE = /^saldo( |$)/;

interface Columns {
  date: number;
  amount: number;
  memo: number;
}

function columnsOf(head: Cell[]): Columns | null {
  const heads = head.map((cell) => plainText(textOf(cell)));
  const date = heads.findIndex((cell) => DATE_HEAD.test(cell));
  const amount = heads.findIndex((cell) => AMOUNT_HEAD.test(cell));
  if (date < 0 || amount < 0) return null;
  const named = heads.findIndex((cell) => MEMO_HEAD.test(cell));
  const memo =
    named >= 0
      ? named
      : heads.findIndex((_, index) => index !== date && index !== amount);
  return { date, amount, memo };
}

function linesUnder(
  body: Cell[][],
  { date, amount, memo }: Columns,
): Statement {
  const { lines, unread } = gathered(
    body
      .filter(
        (cells) =>
          textOf(cells[date]).trim() !== '' &&
          textOf(cells[amount]).trim() !== '',
      )
      .filter((cells) => !BALANCE.test(plainText(textOf(cells[memo]))))
      .filter((cells) => !DATE_HEAD.test(plainText(textOf(cells[date]))))
      .map((cells) => line(cells[date], cells[amount], cells[memo])),
  );
  const spent = lines.filter(({ cents }) => cents < 0).length;
  const flipped = spent * 2 < lines.length;
  return {
    unread,
    flipped,
    lines: flipped
      ? lines.map((found) => ({ ...found, cents: -found.cents }))
      : lines,
  };
}

const NOTHING: Statement = { lines: [], unread: 0 };

function readCsv(text: string): Statement {
  const rows = text.split(/\r?\n/).filter((row) => row.trim() !== '');
  for (const [at, head] of rows.entries()) {
    const separator = SEPARATORS.reduce((best, next) =>
      head.split(next).length > head.split(best).length ? next : best,
    );
    const columns = columnsOf(cellsOf(head, separator));
    if (!columns) continue;
    return linesUnder(
      rows.slice(at + 1).map((row) => cellsOf(row, separator)),
      columns,
    );
  }
  return NOTHING;
}

function readTable(rows: Cell[][]): Statement {
  for (const [at, head] of rows.entries()) {
    const columns = columnsOf(head);
    if (columns) return linesUnder(rows.slice(at + 1), columns);
  }
  return NOTHING;
}

export function readStatement(text: string): Statement | null {
  const statement = /<STMTTRN>/i.test(text) ? readOfx(text) : readCsv(text);
  return statement.lines.length > 0 ? statement : null;
}

type Fault = 'unreadable' | 'pdf' | 'oldSheet' | 'unopened' | 'tooBig';

export type StatementFile = Uint8Array | 'tooBig';

interface PickedFile {
  size: number;
  arrayBuffer(): Promise<ArrayBuffer>;
}

export async function statementFile(file: PickedFile): Promise<StatementFile> {
  if (file.size > STATEMENT_LIMITS.maxBytes) return 'tooBig';
  return file
    .arrayBuffer()
    .then((buffer) => new Uint8Array(buffer))
    .catch(() => new Uint8Array(0));
}

const PDF_START = [0x25, 0x50, 0x44, 0x46];
const OLD_SHEET_START = [0xd0, 0xcf, 0x11, 0xe0];
const startsWith = (bytes: Uint8Array, start: number[]) =>
  start.every((byte, at) => bytes[at] === byte);

const SHEET_LIMITS = {
  ...WORKBOOK_LIMITS,
  fileBytes: STATEMENT_LIMITS.maxBytes,
  inflatedBytes: STATEMENT_LIMITS.maxInflatedBytes,
};

export async function readStatementFile(
  bytes: StatementFile,
): Promise<Statement | Fault> {
  if (bytes === 'tooBig' || bytes.byteLength > STATEMENT_LIMITS.maxBytes) {
    return 'tooBig';
  }
  if (bytes.byteLength === 0) return 'unopened';
  if (startsWith(bytes, PDF_START)) return 'pdf';
  if (startsWith(bytes, OLD_SHEET_START)) return 'oldSheet';
  if (!isZip(bytes)) return readStatement(decodeText(bytes)) ?? 'unreadable';
  const sheets = await readWorkbook(bytes, SHEET_LIMITS).catch(() => []);
  return (
    sheets
      .map(({ rows }) => readTable(rows))
      .find(({ lines }) => lines.length > 0) ?? 'unreadable'
  );
}

export interface StatementLeft {
  unread: number;
  typed: number;
  repeated: number;
  over: number;
}

interface RowsInput {
  month: YearMonth;
  categories: CategoryView[];
  expenses: ExpenseView[];
  incomes: IncomeView[];
  room: number;
  newKey: () => string;
  previous?: BulkRow;
  typed?: BulkRow[];
}

const MIN_MATCH = 3;

const holds = (text: string, part: string) =>
  part.length >= MIN_MATCH && ` ${text} `.includes(` ${part} `);

const longest = <T extends { text: string }>(found: T[]): T | undefined =>
  found.reduce<T | undefined>(
    (best, item) =>
      best && best.text.length >= item.text.length ? best : item,
    undefined,
  );

interface Named {
  id: string;
  text: string;
}

function categoryGuess(known: Map<string, string>, offered: CategoryView[]) {
  const past: Named[] = [...known].map(([text, id]) => ({ id, text }));
  const named: Named[] = offered.map(({ id, name }) => ({
    id,
    text: plainText(name),
  }));
  const fallback =
    named.find(({ text }) => text === plainText(FALLBACK_CATEGORY))?.id ?? null;
  return (name: string): string | null => {
    const text = plainText(name);
    return (
      known.get(text) ??
      longest(past.filter((item) => holds(text, item.text)))?.id ??
      longest(named.filter((item) => holds(text, item.text)))?.id ??
      fallback
    );
  };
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
  {
    month,
    categories,
    expenses,
    incomes,
    room,
    newKey,
    previous,
    typed = [],
  }: RowsInput,
): { rows: BulkRow[]; left: StatementLeft } {
  const listed = offeredCategories(categories, null);
  const offered = new Set(listed.map(({ id }) => id));
  const inGrid = new Set(
    typed.map((row) =>
      [
        row.month ?? month,
        row.side,
        plainText(row.name),
        parseCents(row.amount),
        row.side === 'expense' ? (wholeNumber(row.day) ?? '') : '',
      ].join('|'),
    ),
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
  const seen = new Map<
    YearMonth,
    { launched: Set<string>; got: Set<string> }
  >();
  const seenIn = (own: YearMonth) => {
    const kept = seen.get(own) ?? {
      launched: launchedIn(expenses, own),
      got: new Set(
        monthIncomes(incomes, own).map(({ name, amountCents }) =>
          [plainText(name), amountCents].join('|'),
        ),
      ),
    };
    seen.set(own, kept);
    return kept;
  };
  const found = lines.map(({ memo, cents, day, month: own }) => ({
    own,
    side: cents < 0 ? ('expense' as const) : ('income' as const),
    name: memo.slice(0, LEDGER_LIMITS.nameMaxLength).trim(),
    cents: Math.abs(cents),
    day,
  }));
  const offGrid = found.filter(
    ({ own, side, name, cents, day }) =>
      !inGrid.has(
        [own, side, plainText(name), cents, side === 'expense' ? day : ''].join(
          '|',
        ),
      ),
  );
  const fresh = offGrid.filter(({ own, side, name, cents, day }) =>
    side === 'income'
      ? !seenIn(own).got.has([plainText(name), cents].join('|'))
      : !seenIn(own).launched.has([plainText(name), cents, day].join('|')),
  );
  const categoryOf = categoryGuess(known, listed);
  return {
    rows: fresh.slice(0, room).map(({ own, side, name, cents, day }) => ({
      ...emptyBulkRow(newKey(), previous),
      ...(own === month ? {} : { month: own }),
      side,
      name,
      amount: formatAmount(cents),
      day: String(day),
      categoryId: side === 'expense' ? categoryOf(name) : null,
    })),
    left: {
      unread,
      typed: found.length - offGrid.length,
      repeated: offGrid.length - fresh.length,
      over: Math.max(0, fresh.length - room),
    },
  };
}

export function statementSummary(
  rows: BulkRow[],
  left: StatementLeft,
  flipped = false,
): string {
  const sides = SIDE_OPTIONS.map(({ value }) => ({
    side: value,
    count: rows.filter((row) => row.side === value).length,
  })).filter(({ count }) => count > 0);
  const came =
    sides.length === 0
      ? 'Nenhum lançamento do extrato.'
      : `${sides.map(({ side, count }) => sideCount(side, count)).join(' e ')} do extrato.`;
  const out = [
    left.unread > 0 ? `${left.unread} que não deu para ler` : null,
    left.typed > 0 ? `${left.typed} já na grade` : null,
    left.repeated > 0
      ? `${left.repeated} já ${left.repeated === 1 ? 'lançado' : 'lançados'}`
      : null,
    left.over > 0 ? `${left.over} além do limite da grade` : null,
  ].filter(Boolean);
  const away = rows.filter((row) => row.month).length;
  return [
    came,
    away > 0 ? `${away} ${away === 1 ? 'vai' : 'vão'} para outro mês.` : null,
    out.length > 0 ? `De fora: ${out.join(', ')}.` : null,
    flipped && rows.length > 0 ? STATEMENT_TEXTS.flipped : null,
  ]
    .filter(Boolean)
    .join(' ');
}

interface ImportInput extends Omit<RowsInput, 'room' | 'previous'> {
  rows: BulkRow[];
}

export async function importStatement(
  file: StatementFile,
  { rows, ...input }: ImportInput,
): Promise<{ rows: BulkRow[] | null; note: string }> {
  const statement = await readStatementFile(file);
  if (typeof statement === 'string') {
    return { rows: null, note: STATEMENT_TEXTS[statement] };
  }
  const filled = rows.filter((row) => !isBlankRow(row));
  const found = statementRows(statement, {
    ...input,
    room: BULK_LIMITS.maxRows - filled.length,
    previous: rows.at(-1),
    typed: filled,
  });
  return {
    rows: found.rows.length > 0 ? [...filled, ...found.rows] : null,
    note: statementSummary(found.rows, found.left, statement.flipped),
  };
}
