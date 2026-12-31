import { _, monthSheet } from '../../testing/monthSheet';
import {
  fileNameYear,
  hasEntries,
  isMonthSheet,
  parseSheetYear,
  readSheets,
  type Sheet,
  sheetMonth,
  sheetYear,
} from './sheetRead';

describe('sheet months', () => {
  it('reads the month from the name of the sheet', () => {
    expect(sheetMonth('Março', 2026)).toBe('2026-03');
    expect(sheetMonth(' dezembro ', 2026)).toBe('2026-12');
    expect(sheetMonth('Panorama anual', 2026)).toBeNull();
  });

  it('knows a month sheet by its name, and whether any has entries', () => {
    expect(isMonthSheet(' Março ')).toBe(true);
    expect(isMonthSheet('Panorama anual')).toBe(false);
    expect(hasEntries([monthSheet('Março')])).toBe(true);
    expect(hasEntries([{ name: 'Março', rows: [] }])).toBe(false);
    expect(hasEntries([{ name: 'Resumo', rows: [['Nome', 'Valor']] }])).toBe(
      false,
    );
  });

  it('accepts only a year the ledger takes', () => {
    expect(parseSheetYear(' 2025 ')).toBe(2025);
    expect(parseSheetYear('25')).toBeNull();
    expect(parseSheetYear('1999')).toBeNull();
    expect(parseSheetYear('2200')).toBeNull();
    expect(parseSheetYear('')).toBeNull();
  });

  it('does not take an amount for a date when looking for the year', () => {
    const noDates: Sheet = {
      name: 'Março',
      rows: [
        ['Nome', 'Categoria', 'Valor'],
        ['Carro', 'Transporte', 40000],
      ],
    };
    expect(sheetYear([noDates])).toBeNull();
  });

  it('finds the year in the dates of the month sheets', () => {
    expect(sheetYear([monthSheet('Março')])).toBe(2026);
    expect(sheetYear([{ name: 'Março', rows: [['Nome', 12]] }])).toBeNull();
  });

  it('finds the year in the name of the file', () => {
    expect(fileNameYear('Planilha Financeira do Dell - 2025 .xlsx')).toBe(2025);
    expect(fileNameYear('financas_2024.xlsx')).toBe(2024);
    expect(fileNameYear('planilha.xlsx')).toBeNull();
    expect(fileNameYear('planilha 1999.xlsx')).toBeNull();
    expect(fileNameYear('planilha 120250.xlsx')).toBeNull();
    expect(fileNameYear('planilha 2024-2025.xlsx')).toBeNull();
    expect(fileNameYear('2025 planilha 2025.xlsx')).toBe(2025);
  });
});

describe('readSheets', () => {
  const read = readSheets(
    [
      {
        name: 'Panorama anual',
        rows: [
          ['Nome', 'Valor'],
          ['x', 1],
        ],
      },
      monthSheet('Março'),
    ],
    2026,
  );

  it('reads the three expense blocks wherever they sit', () => {
    expect(read.months).toEqual(['2026-03']);
    expect(
      read.expenses.map(({ source, name, cents }) => [source, name, cents]),
    ).toEqual([
      ['fixed', 'Internet', 9990],
      ['fixed', 'Academia', 12000],
      ['debit', 'Padaria', 1850],
      ['debit', 'Táxi', 3200],
      ['debit', 'Ração', 15000],
      ['card', 'Notebook', 40000],
      ['card', 'Cinema', 6000],
      ['card', 'Carro', 90000],
    ]);
    expect(readSheets([monthSheet('Março', 4)], 2026).expenses).toEqual(
      read.expenses,
    );
  });

  it('takes the day from a date or from a plain number, and the installment', () => {
    const byName = Object.fromEntries(
      read.expenses.map((row) => [row.name, row]),
    );
    expect(byName.Padaria).toMatchObject({ day: 14, category: 'Mercado' });
    expect(byName['Táxi'].day).toBe(27);
    expect(byName['Ração'].day).toBe(9);
    expect(byName.Internet.day).toBeNull();
    expect(byName.Notebook).toMatchObject({
      day: 5,
      installment: { current: 3, total: 10 },
    });
    expect(byName.Carro.category).toBe('Outros');
  });

  it('reads incomes and investments up to their totals, and counts what it skipped', () => {
    expect(read.incomes).toEqual([
      { month: '2026-03', name: 'Salário', cents: 500000 },
      { month: '2026-03', name: 'Extra', cents: 35025 },
    ]);
    expect(read.investments).toEqual([
      { month: '2026-03', name: 'Tesouro', cents: 50000 },
    ]);
    expect(read.skipped).toBe(2);
  });
});

describe('readSheets on odd rows', () => {
  const block = (...rows: Sheet['rows']): Sheet => ({
    name: 'Março',
    rows: [['Nome', 'Data', 'Categoria', 'Valor'], ...rows],
  });
  const read = (...rows: Sheet['rows']) => readSheets([block(...rows)], 2026);

  it('keeps going past an expense whose name starts with total', () => {
    const { expenses } = read(
      ['TotalPass', 5, 'Saúde', 99.9],
      ['Padaria', 6, 'Mercado', 12],
      ['Total geral', _, _, 111.9],
      ['Depois', 7, 'Mercado', 1],
    );
    expect(expenses.map((row) => row.name)).toEqual(['TotalPass', 'Padaria']);
  });

  it('reads an amount written as text and counts the ones it cannot read', () => {
    const { expenses, skipped } = read(
      ['Mercado', 1, 'Mercado', '1.234,56'],
      ['Feira', 2, 'Mercado', '1234.56'],
      ['Zero', 3, 'Mercado', 0],
      ['Estorno', 4, 'Mercado', -50],
      ['Demais', 5, 'Mercado', 99999999.99],
      ['Vazio', 6, 'Mercado', _],
    );
    expect(expenses.map((row) => row.cents)).toEqual([123456, 123456]);
    expect(skipped).toBe(4);
  });

  it('takes the day from a date written as text', () => {
    const { expenses } = read(['Mercado', '15/03/2026', 'Mercado', 10]);
    expect(expenses[0].day).toBe(15);
  });

  it('reads an income written as text and counts the one it cannot read', () => {
    const sheet: Sheet = {
      name: 'Março',
      rows: [
        ['Entradas'],
        ['Salário', '5.000,00'],
        ['Bônus', 'a combinar'],
        ['Total', 5000],
      ],
    };
    const { incomes, skipped } = readSheets([sheet], 2026);
    expect(incomes).toEqual([
      { month: '2026-03', name: 'Salário', cents: 500000 },
    ]);
    expect(skipped).toBe(1);
  });
});
