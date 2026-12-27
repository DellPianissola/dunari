import { MONTH_NAMES } from './month';
import { SHEET_LABELS, type Sheet, type SheetCell } from './sheetRead';

export const TEMPLATE_FILE = 'dunari-modelo.xlsx';

export type TemplateTone =
  'fixed' | 'card' | 'debit' | 'income' | 'investment' | 'category';
export type TemplateStyle =
  | 'title'
  | 'tileLabel'
  | 'tileMoney'
  | 'header'
  | 'text'
  | 'money'
  | 'date'
  | 'percent'
  | 'totalLabel'
  | 'totalMoney'
  | `band:${TemplateTone}`;

export interface TemplateMark {
  row: number;
  column: number;
  style: TemplateStyle;
  formula?: string;
  across?: number;
  down?: number;
}

export interface TemplateChoice {
  column: number;
  from: number;
  to: number;
  list: string;
}

export interface TemplateSheet extends Sheet {
  marks: TemplateMark[];
  widths: number[];
  choices: TemplateChoice[];
}

const LETTERS = 26;
const FIRST_LETTER = 65;

export function columnName(index: number): string {
  let name = '';
  for (
    let left = index + 1;
    left > 0;
    left = Math.floor((left - 1) / LETTERS)
  ) {
    name = String.fromCharCode(FIRST_LETTER + ((left - 1) % LETTERS)) + name;
  }
  return name;
}

const cellName = (row: number, column: number): string =>
  `${columnName(column)}${row + 1}`;

const PAID = '"Sim,Não"';
const KIND = '"Débito,Crédito"';

const WIDTHS = [
  2.5, 24, 10, 12, 18, 14, 2.5, 24, 10, 18, 14, 2.5, 22, 14, 2.5, 20, 14, 10,
];
const FIXED = { column: 1, rows: 12 };
const CARD = { column: 1, rows: 40 };
const DEBIT = { column: 7, rows: 60 };
const INCOME = { column: 12, rows: 8 };
const INVESTMENT = { column: 12, rows: 6 };
const SUMMARY = { column: 15, headers: [SHEET_LABELS.category, 'Gasto', '%'] };
const TILES = { row: 1, spending: 7, balance: 9, across: 2, down: 2 };
const LIST_ACROSS = 2;
const TOTALS_ROW = 4;
const BLOCKS_ROW = 6;
const GAP_ROWS = 2;

interface Field {
  text: string;
  style: TemplateStyle;
  list?: string;
}

interface Block {
  first: number;
  last: number;
  column: number;
  across: number;
}

const amountOf = (block: Block): number => block.column + block.across - 1;

const sumOf = (column: number, first: number, last: number): string =>
  `SUM(${cellName(first, column)}:${cellName(last, column)})`;

class Draft {
  readonly rows: SheetCell[][] = [];
  readonly marks: TemplateMark[] = [];
  readonly choices: TemplateChoice[] = [];

  put(
    row: number,
    column: number,
    style: TemplateStyle,
    content: {
      text?: string;
      formula?: string;
      across?: number;
      down?: number;
    } = {},
  ): void {
    const { text, ...mark } = content;
    this.marks.push({ row, column, style, ...mark });
    if (text === undefined) return;
    while (this.rows.length <= row) this.rows.push([]);
    const cells = this.rows[row];
    while (cells.length < column) cells.push(null);
    cells[column] = text;
  }

  table(
    row: number,
    column: number,
    title: string,
    tone: TemplateTone,
    fields: Field[],
    size: number,
  ): Block {
    const block = {
      first: row + 2,
      last: row + 1 + size,
      column,
      across: fields.length,
    };
    this.put(row, column, `band:${tone}`, {
      text: title,
      across: block.across,
    });
    fields.forEach(({ text, style, list }, at) => {
      this.put(row + 1, column + at, 'header', { text });
      for (let line = block.first; line <= block.last; line += 1) {
        this.put(line, column + at, style);
      }
      if (list) {
        this.choices.push({
          column: column + at,
          from: block.first,
          to: block.last,
          list,
        });
      }
    });
    return block;
  }

  list(
    row: number,
    column: number,
    title: string,
    tone: TemplateTone,
    size: number,
  ): { total: string; end: number } {
    const end = row + size + 1;
    const amount = column + LIST_ACROSS - 1;
    this.put(row, column, `band:${tone}`, { text: title, across: LIST_ACROSS });
    for (let line = row + 1; line < end; line += 1) {
      this.put(line, column, 'text');
      this.put(line, amount, 'money');
    }
    this.put(end, column, 'totalLabel', { text: SHEET_LABELS.total });
    this.put(end, amount, 'totalMoney', {
      formula: sumOf(amount, row + 1, end - 1),
    });
    return { total: cellName(end, amount), end };
  }

  total(row: number, text: string, block: Block): string {
    const amount = amountOf(block);
    this.put(row, block.column, 'totalLabel', {
      text,
      across: block.across - 1,
    });
    this.put(row, amount, 'totalMoney', {
      formula: sumOf(amount, block.first, block.last),
    });
    return cellName(row, amount);
  }

  tile(column: number, text: string, formula: string): string {
    const { row, across } = TILES;
    this.put(row, column, 'tileLabel', { text, across });
    this.put(row + 1, column, 'tileMoney', { formula, across });
    return cellName(row + 1, column);
  }

  summary(
    first: number,
    categories: string[],
    spending: string,
    blocks: Block[],
  ): void {
    const { column, headers } = SUMMARY;
    const whole = (at: number) => `$${columnName(at)}:$${columnName(at)}`;
    this.put(first - 2, column, 'band:category', {
      text: 'Gastos por categoria',
      across: headers.length,
    });
    headers.forEach((text, at) =>
      this.put(first - 1, column + at, 'header', { text }),
    );
    (categories.length ? categories : [undefined]).forEach((text, at) => {
      const row = first + at;
      const here = cellName(row, column);
      this.put(row, column, 'text', { text });
      this.put(row, column + 1, 'money', {
        formula: blocks
          .map((block) => {
            const amount = amountOf(block);
            return `SUMIF(${whole(amount - 1)},${here},${whole(amount)})`;
          })
          .join('+'),
      });
      this.put(row, column + 2, 'percent', {
        formula: `IF(${spending}=0,0,${cellName(row, column + 1)}/${spending})`,
      });
    });
  }
}

function monthLayout(name: string, categories: string[]): TemplateSheet {
  const draft = new Draft();
  const summaryFirst = BLOCKS_ROW + 2;
  const summaryLast = summaryFirst + Math.max(categories.length, 1) - 1;
  const summaryColumn = columnName(SUMMARY.column);
  const text = (label: string): Field => ({ text: label, style: 'text' });
  const named = text(SHEET_LABELS.name);
  const dated: Field = { text: SHEET_LABELS.date, style: 'date' };
  const category: Field = {
    ...text(SHEET_LABELS.category),
    list: `$${summaryColumn}$${summaryFirst + 1}:$${summaryColumn}$${summaryLast + 1}`,
  };
  const amount: Field = { text: SHEET_LABELS.amount, style: 'money' };

  const fixed = draft.table(
    BLOCKS_ROW,
    FIXED.column,
    'Fixos',
    'fixed',
    [
      named,
      { ...text('Pago?'), list: PAID },
      { ...text('Tipo'), list: KIND },
      category,
      amount,
    ],
    FIXED.rows,
  );
  const cardTotalRow = fixed.last + GAP_ROWS;
  const card = draft.table(
    cardTotalRow + GAP_ROWS,
    CARD.column,
    'Cartão de Crédito',
    'card',
    [named, text(SHEET_LABELS.installments), dated, category, amount],
    CARD.rows,
  );
  const debit = draft.table(
    BLOCKS_ROW,
    DEBIT.column,
    'Gastos do Mês (débito)',
    'debit',
    [named, dated, category, amount],
    DEBIT.rows,
  );
  const income = draft.list(
    BLOCKS_ROW,
    INCOME.column,
    SHEET_LABELS.incomes,
    'income',
    INCOME.rows,
  );
  const investment = draft.list(
    income.end + GAP_ROWS,
    INVESTMENT.column,
    SHEET_LABELS.investments,
    'investment',
    INVESTMENT.rows,
  );

  draft.put(TILES.row, FIXED.column, 'title', {
    text: name,
    across: fixed.across,
    down: TILES.down,
  });
  const spending = draft.tile(
    TILES.spending,
    'Total de gastos',
    [
      draft.total(TOTALS_ROW, 'Total de fixos', fixed),
      draft.total(cardTotalRow, 'Total de cartão de crédito', card),
      draft.total(TOTALS_ROW, 'Total de gastos do mês', debit),
    ].join('+'),
  );
  draft.tile(
    TILES.balance,
    'Saldo',
    `${income.total}-${spending}-${investment.total}`,
  );
  draft.summary(summaryFirst, categories, spending, [fixed, debit]);

  return {
    name,
    rows: draft.rows,
    marks: draft.marks,
    widths: WIDTHS,
    choices: draft.choices,
  };
}

export function sheetTemplate(categories: string[] = []): TemplateSheet[] {
  return MONTH_NAMES.map((name) => monthLayout(name, categories));
}
