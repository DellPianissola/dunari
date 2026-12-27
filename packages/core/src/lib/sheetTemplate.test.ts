import { readSheets, type Sheet, type SheetCell } from './sheetRead';
import {
  sheetTemplate,
  TEMPLATE_FILE,
  type TemplateSheet,
} from './sheetTemplate';

const EMPTY = {
  months: [],
  expenses: [],
  incomes: [],
  investments: [],
  skipped: 0,
};

function spot(sheet: Sheet, text: string, nth = 0): [number, number] {
  const found: [number, number][] = [];
  sheet.rows.forEach((cells, row) =>
    cells.forEach((cell, column) => {
      if (cell === text) found.push([row, column]);
    }),
  );
  return found[nth];
}

function filled(template: TemplateSheet): Sheet {
  const rows = template.rows.map((cells) => [...cells]);
  const write = (row: number, column: number, value: SheetCell) => {
    while (rows.length <= row) rows.push([]);
    rows[row][column] = value;
  };
  const under = (text: string, nth: number, values: SheetCell[]) => {
    const [row, column] = spot(template, text, nth);
    values.forEach((value, at) => write(row + 1, column + at, value));
  };
  under('Nome', 0, ['Internet', 'Sim', 'Débito', null, 99.9]);
  under('Nome', 1, ['Padaria', 46095, 'Mercado', 18.5]);
  under('Nome', 2, ['Notebook', '3/10', null, null, 400]);
  under('Entradas', 0, ['Salário', 5000]);
  under('Investimentos', 0, ['Tesouro', 500]);
  return { name: template.name, rows };
}

describe('sheetTemplate', () => {
  it('has a sheet for each month and nothing to import', () => {
    const sheets = sheetTemplate(['Mercado', 'Lazer']);

    expect(sheets.map(({ name }) => name)).toEqual([
      'Janeiro',
      'Fevereiro',
      'Março',
      'Abril',
      'Maio',
      'Junho',
      'Julho',
      'Agosto',
      'Setembro',
      'Outubro',
      'Novembro',
      'Dezembro',
    ]);
    expect(readSheets(sheets, 2026)).toEqual(EMPTY);
    expect(readSheets(sheetTemplate(), 2026)).toEqual(EMPTY);
    expect(TEMPLATE_FILE).toMatch(/\.xlsx$/);
  });

  it('is read block by block once a row is filled under the headers', () => {
    const read = readSheets([filled(sheetTemplate(['Mercado'])[2])], 2026);

    expect(read.months).toEqual(['2026-03']);
    expect(
      read.expenses.map(({ source, name, cents, category, installment }) => [
        source,
        name,
        cents,
        category,
        installment,
      ]),
    ).toEqual([
      ['fixed', 'Internet', 9990, 'Outros', null],
      ['debit', 'Padaria', 1850, 'Mercado', null],
      ['card', 'Notebook', 40000, 'Outros', { current: 3, total: 10 }],
    ]);
    expect(read.incomes).toEqual([
      { month: '2026-03', name: 'Salário', cents: 500000 },
    ]);
    expect(read.investments).toEqual([
      { month: '2026-03', name: 'Tesouro', cents: 50000 },
    ]);
    expect(read.skipped).toBe(0);
  });

  it('offers the categories of the space in every category column', () => {
    const [sheet] = sheetTemplate(['Mercado', 'Lazer', 'Pet']);
    const [row, column] = spot(sheet, 'Gastos por categoria');

    expect([2, 3, 4].map((line) => sheet.rows[row + line][column])).toEqual([
      'Mercado',
      'Lazer',
      'Pet',
    ]);
    const lists = sheet.choices.filter(({ list }) => list.startsWith('$'));
    expect(lists).toHaveLength(3);
    expect(new Set(lists.map(({ list }) => list))).toEqual(
      new Set([`$P$${row + 3}:$P$${row + 5}`]),
    );
  });

  it('sums each block where the totals point', () => {
    const [sheet] = sheetTemplate();
    const formulas = sheet.marks.flatMap(({ formula }) => formula ?? []);

    expect(formulas).toContain('SUM(F9:F20)');
    expect(formulas).toContain('SUM(K9:K68)');
    expect(formulas).toContain('SUM(F26:F65)');
    expect(formulas).toContain('F5+F22+K5');
    expect(formulas).toContain('N16-H3-N25');
  });
});
