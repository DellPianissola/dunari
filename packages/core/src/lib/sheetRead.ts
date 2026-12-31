import { DAY_MS } from '../constants';
import { LEDGER_LIMITS } from './limits';
import { parseCents } from './money';
import { MONTH_NAMES, monthsOfYear, YEAR_RANGE, type YearMonth } from './month';
import { plainText } from './text';

export const FALLBACK_CATEGORY = 'Outros';
export const SHEET_LABELS = {
  name: 'Nome',
  amount: 'Valor',
  category: 'Categoria',
  date: 'Data',
  installments: 'Parcelas',
  incomes: 'Entradas',
  investments: 'Investimentos',
  total: 'Total:',
} as const;

export type SheetCell = string | number | null;

export interface Sheet {
  name: string;
  rows: SheetCell[][];
}

export type SheetSource = 'fixed' | 'card' | 'debit';

export interface SheetExpense {
  month: YearMonth;
  source: SheetSource;
  name: string;
  cents: number;
  category: string;
  day: number | null;
  installment: { current: number; total: number } | null;
}

export interface SheetAmount {
  month: YearMonth;
  name: string;
  cents: number;
}

export interface SheetRead {
  months: YearMonth[];
  expenses: SheetExpense[];
  incomes: SheetAmount[];
  investments: SheetAmount[];
  skipped: number;
}

const SHEET_NAMES = MONTH_NAMES.map(plainText);
export const EXCEL_EPOCH = Date.UTC(1899, 11, 30);
const BLANK_ROWS_THAT_END_A_BLOCK = 3;
const AMOUNT_REACH = 3;
const INSTALLMENT = /(\d+)\s*\/\s*(\d+)/;
const TOTAL = /^total( |$)/;
const YEAR = /^\d{4}$/;
const YEAR_IN_NAME = /(?<!\d)\d{4}(?!\d)/g;

const label = (cell: SheetCell | undefined): string =>
  typeof cell === 'string' ? plainText(cell).replace(/[:?]+$/, '') : '';

const LABELS = Object.fromEntries(
  Object.entries(SHEET_LABELS).map(([key, text]) => [key, label(text)]),
) as Record<keyof typeof SHEET_LABELS, string>;

const textOf = (cell: SheetCell | undefined): string =>
  cell === null || cell === undefined ? '' : String(cell).trim();

function centsOf(cell: SheetCell | undefined): number | null {
  if (typeof cell === 'string') return parseCents(cell);
  if (typeof cell !== 'number' || !Number.isFinite(cell)) return null;
  const cents = Math.round(cell * 100);
  return cents > 0 && cents <= LEDGER_LIMITS.maxCents ? cents : null;
}

const serialDate = (serial: number): Date =>
  new Date(EXCEL_EPOCH + Math.floor(serial) * DAY_MS);

function dayOf(cell: SheetCell | undefined): number | null {
  const { min, max } = LEDGER_LIMITS.day;
  if (typeof cell === 'number') {
    if (cell >= min && cell <= max) return Math.floor(cell);
    return cell > max ? serialDate(cell).getUTCDate() : null;
  }
  const day = Number(/^(\d{1,2})(\D|$)/.exec(textOf(cell))?.[1]);
  return day >= min && day <= max ? day : null;
}

const inRange = (year: number): boolean =>
  year >= YEAR_RANGE.min && year <= YEAR_RANGE.max;

export function parseSheetYear(text: string): number | null {
  const clean = text.trim();
  return YEAR.test(clean) && inRange(Number(clean)) ? Number(clean) : null;
}

export function fileNameYear(name: string): number | null {
  const years = new Set(
    (name.match(YEAR_IN_NAME) ?? []).map(Number).filter(inRange),
  );
  const [year] = years;
  return years.size === 1 ? year : null;
}

export function isMonthSheet(name: string): boolean {
  return SHEET_NAMES.includes(plainText(name));
}

export function sheetMonth(name: string, year: number): YearMonth | null {
  const index = SHEET_NAMES.indexOf(plainText(name));
  return index < 0 ? null : monthsOfYear(year)[index];
}

interface Table {
  row: number;
  name: number;
  amount: number;
  category: number | null;
  date: number | null;
  installment: number | null;
  source: SheetSource;
}

function tablesOf(rows: SheetCell[][]): Table[] {
  const tables: Table[] = [];
  rows.forEach((cells, row) => {
    cells.forEach((cell, name) => {
      if (label(cell) !== LABELS.name) return;
      const columns = new Map<string, number>();
      for (let at = name + 1; at < cells.length; at += 1) {
        const header = label(cells[at]);
        if (header === LABELS.name) break;
        if (header && !columns.has(header)) columns.set(header, at);
        if (header === LABELS.amount) break;
      }
      const amount = columns.get(LABELS.amount);
      if (amount === undefined) return;
      const installment = columns.get(LABELS.installments) ?? null;
      const date = columns.get(LABELS.date) ?? null;
      const source: SheetSource =
        installment !== null ? 'card' : date !== null ? 'debit' : 'fixed';
      tables.push({
        row,
        name,
        amount,
        category: columns.get(LABELS.category) ?? null,
        date,
        installment,
        source,
      });
    });
  });
  return tables;
}

function* bodyOf(
  rows: SheetCell[][],
  from: number,
  nameAt: number,
): Generator<SheetCell[]> {
  let blanks = 0;
  for (let row = from; row < rows.length; row += 1) {
    const cells = rows[row] ?? [];
    const name = label(cells[nameAt]);
    if (name === LABELS.name || TOTAL.test(name)) return;
    if (name === '') {
      blanks += 1;
      if (blanks >= BLANK_ROWS_THAT_END_A_BLOCK) return;
      continue;
    }
    blanks = 0;
    yield cells;
  }
}

export function sheetYear(sheets: Sheet[]): number | null {
  const seen = new Map<number, number>();
  for (const sheet of sheets) {
    if (!isMonthSheet(sheet.name)) continue;
    for (const table of tablesOf(sheet.rows)) {
      if (table.date === null) continue;
      for (const cells of bodyOf(sheet.rows, table.row + 1, table.name)) {
        const cell = cells[table.date];
        if (typeof cell !== 'number') continue;
        const year = serialDate(cell).getUTCFullYear();
        if (inRange(year)) seen.set(year, (seen.get(year) ?? 0) + 1);
      }
    }
  }
  const [best] = [...seen].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
  return best?.[0] ?? null;
}

function amountBeside(cells: SheetCell[], nameAt: number): SheetCell {
  for (let at = nameAt + 1; at <= nameAt + AMOUNT_REACH; at += 1) {
    const cell = cells[at];
    if (typeof cell === 'number') return cell;
    if (typeof cell === 'string' && parseCents(cell) !== null) return cell;
  }
  return null;
}

function titled(rows: SheetCell[][], title: string): [number, number] | null {
  for (let row = 0; row < rows.length; row += 1) {
    const cells = rows[row] ?? [];
    for (let at = 0; at < cells.length; at += 1) {
      if (label(cells[at]) === title && amountBeside(cells, at) === null) {
        return [row, at];
      }
    }
  }
  return null;
}

export function readSheets(sheets: Sheet[], year: number): SheetRead {
  const read: SheetRead = {
    months: [],
    expenses: [],
    incomes: [],
    investments: [],
    skipped: 0,
  };
  const clip = (name: string) => name.slice(0, LEDGER_LIMITS.nameMaxLength);

  for (const sheet of sheets) {
    const month = sheetMonth(sheet.name, year);
    if (!month) continue;
    const before =
      read.expenses.length + read.incomes.length + read.investments.length;

    for (const table of tablesOf(sheet.rows)) {
      for (const cells of bodyOf(sheet.rows, table.row + 1, table.name)) {
        const cents = centsOf(cells[table.amount]);
        if (cents === null) {
          read.skipped += 1;
          continue;
        }
        const parcels =
          table.installment === null
            ? null
            : INSTALLMENT.exec(textOf(cells[table.installment]));
        read.expenses.push({
          month,
          source: table.source,
          name: clip(textOf(cells[table.name])),
          cents,
          category:
            (table.category === null ? '' : textOf(cells[table.category])) ||
            FALLBACK_CATEGORY,
          day: table.date === null ? null : dayOf(cells[table.date]),
          installment: parcels
            ? { current: Number(parcels[1]), total: Number(parcels[2]) }
            : null,
        });
      }
    }

    for (const [title, into] of [
      [LABELS.incomes, read.incomes],
      [LABELS.investments, read.investments],
    ] as const) {
      const at = titled(sheet.rows, title);
      if (!at) continue;
      for (const cells of bodyOf(sheet.rows, at[0] + 1, at[1])) {
        const cents = centsOf(amountBeside(cells, at[1]));
        if (cents === null) {
          read.skipped += 1;
          continue;
        }
        into.push({ month, name: clip(textOf(cells[at[1]])), cents });
      }
    }

    const after =
      read.expenses.length + read.incomes.length + read.investments.length;
    if (after > before) read.months.push(month);
  }
  read.months.sort();
  return read;
}

export function hasEntries(sheets: Sheet[]): boolean {
  return sheets.some(
    (sheet) => readSheets([sheet], YEAR_RANGE.min).months.length > 0,
  );
}
