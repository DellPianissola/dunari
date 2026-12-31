import type { CategoryView } from '@dunari/contracts/ledger';
import {
  buildBulk,
  bulkStatus,
  bulkSummary,
  addRow,
  withSide,
  changeRow,
  BULK_TEXTS,
  type BulkRow,
  emptyBulkRow,
  isBlankRow,
  isFull,
  pasteInto,
  rowsFromPaste,
  removeRow,
  bulkTotals,
} from './bulkEntries';
import { method } from '../../testing/paymentMethods';
import { BULK_LIMITS } from './limits';
import { formatCents } from './money';

const category = (
  id: string,
  name: string,
  position: number,
): CategoryView => ({
  id,
  name,
  color: 'sand',
  icon: 'cart',
  position,
  archived: false,
  deleted: false,
});

const CATEGORIES = [
  category('market', 'Mercado', 0),
  category('health', 'Saúde', 1),
];

let keys = 0;
const newKey = () => `row-${(keys += 1)}`;
beforeEach(() => {
  keys = 0;
});

const row = (over: Partial<BulkRow> = {}): BulkRow => ({
  ...emptyBulkRow(newKey()),
  name: 'Feira',
  amount: '82,40',
  categoryId: 'market',
  ...over,
});

describe('rows', () => {
  it('starts blank and keeps the day, who spent and the category of the row above', () => {
    const above = row({ spentBy: 'paul', day: '10' });
    expect(isBlankRow(emptyBulkRow('a'))).toBe(true);
    expect(emptyBulkRow('b', above)).toMatchObject({
      key: 'b',
      name: '',
      amount: '',
      day: '10',
      spentBy: 'paul',
      categoryId: 'market',
    });
  });

  it('keeps what the row above was paid with', () => {
    const [, next] = addRow([row({ paidWithId: 'card' })], newKey);
    expect(next.paidWithId).toBe('card');
  });

  it('lets go of the month of a row that is emptied, and keeps it otherwise', () => {
    const rows = [row({ name: 'Pão', amount: '10', month: '2026-11' })];
    expect(changeRow(rows, rows[0].key, { name: 'Bolo' })[0].month).toBe(
      '2026-11',
    );
    const emptied = changeRow(
      changeRow(rows, rows[0].key, { name: '' }),
      rows[0].key,
      { amount: '' },
    );
    expect('month' in emptied[0]).toBe(false);
  });

  it('launches a row in its own month when it carries one', () => {
    const build = buildBulk(
      [
        row({ name: 'Pão', amount: '10', month: '2026-11' }),
        row({ name: 'Pix', amount: '20', side: 'income', month: '2026-10' }),
        row({ name: 'Feira', amount: '30' }),
      ],
      '2026-12',
    );
    expect(build.entries.map(({ startMonth }) => startMonth)).toEqual([
      '2026-11',
      '2026-12',
    ]);
    expect(build.incomes.map(({ month }) => month)).toEqual(['2026-10']);
    expect(build.moved).toBe(false);
  });

  it('adds a row of the asked side, following the last one of that side', () => {
    const rows = [
      row({ side: 'income', spentBy: 'paul' }),
      row({ side: 'expense', spentBy: 'chani' }),
    ];
    expect(addRow(rows, newKey, 'income').at(-1)).toMatchObject({
      side: 'income',
      spentBy: 'paul',
      name: '',
    });
    expect(addRow(rows, newKey).at(-1)).toMatchObject({ side: 'expense' });
  });

  it('gives a side its first row only when it has none', () => {
    const rows = [row({ side: 'expense' })];
    expect(withSide(rows, 'expense', newKey)).toBe(rows);
    const both = withSide(rows, 'income', newKey);
    expect(both).toHaveLength(2);
    expect(both[1]).toMatchObject({ side: 'income', name: '', amount: '' });
  });

  it('adds a row that follows the last one', () => {
    const rows = addRow([row({ spentBy: 'paul' })], newKey);
    expect(rows).toHaveLength(2);
    expect(rows[1]).toMatchObject({
      name: '',
      categoryId: 'market',
      spentBy: 'paul',
    });
  });

  it('repeats a typed day on the blank rows right below', () => {
    const rows = [
      row({ key: 'a' }),
      emptyBulkRow('b'),
      emptyBulkRow('c'),
      row({ key: 'd' }),
      emptyBulkRow('e'),
    ];
    const days = (list: BulkRow[]) => list.map((item) => item.day);
    const typed = changeRow(changeRow(rows, 'a', { day: '1' }), 'a', {
      day: '10',
    });
    expect(days(typed)).toEqual(['10', '10', '10', '', '']);

    const own = changeRow(typed, 'b', { day: '12' });
    expect(days(own)).toEqual(['10', '12', '12', '', '']);
    expect(days(changeRow(own, 'a', { day: '9' }))[1]).toBe('12');
    expect(days(changeRow(own, 'a', { name: 'Pão' }))).toEqual(days(own));
  });

  it('puts what was pasted where the cursor is, over a blank row', () => {
    const typed = row({ key: 'a' });
    const pasted = [row({ key: 'p1' }), row({ key: 'p2' })];
    const keys = (rows: BulkRow[]) => rows.map((item) => item.key);

    expect(keys(pasteInto([typed, emptyBulkRow('b')], 1, pasted))).toEqual([
      'a',
      'p1',
      'p2',
    ]);
    expect(keys(pasteInto([typed], 0, pasted))).toEqual(['a', 'p1', 'p2']);
  });

  it('stops growing at the most rows one launch takes', () => {
    const full = Array.from({ length: BULK_LIMITS.maxRows }, () => row());
    expect(isFull(full)).toBe(true);
    expect(addRow(full, newKey)).toBe(full);
    expect(pasteInto(full, 0, [row()])).toHaveLength(BULK_LIMITS.maxRows);
  });

  it('removes a row and never leaves the grid empty', () => {
    const rows = [row({ key: 'a' }), row({ key: 'b' })];
    expect(removeRow(rows, 'a', newKey).map((item) => item.key)).toEqual(['b']);
    const last = removeRow([row({ key: 'a' })], 'a', newKey);
    expect(last).toHaveLength(1);
    expect(isBlankRow(last[0])).toBe(true);
  });
});

describe('buildBulk', () => {
  it('builds every filled row, skipping the blank ones', () => {
    const build = buildBulk(
      [
        row(),
        emptyBulkRow('blank'),
        row({
          name: 'Tênis',
          amount: '300',
          kind: 'INSTALLMENT',
          installments: '3',
        }),
      ],
      '2026-12',
    );

    expect(build.missing).toEqual({});
    expect(build.sides.expense).toEqual({ count: 2, cents: 38240 });
    expect(build.filled).toBe(2);
    expect(build.entries).toMatchObject([
      {
        name: 'Feira',
        totalCents: 8240,
        kind: 'ONE_OFF',
        startMonth: '2026-12',
      },
      {
        name: 'Tênis',
        totalCents: 30000,
        installments: 3,
        firstInstallment: 1,
        paidWithId: null,
        afterClosing: false,
      },
    ]);
    expect(bulkStatus(build)).toBeNull();
  });

  it('sends a purchase made after the card closed to the next month, and says so', () => {
    const card = method({ closingDay: 20 });
    const rows = [
      row({ day: '25', paidWithId: 'card' }),
      row({ day: '10', paidWithId: 'card' }),
    ];

    const build = buildBulk(rows, '2026-12', [card]);
    expect(build.entries.map((entry) => entry.startMonth)).toEqual([
      '2027-01',
      '2026-12',
    ]);
    expect(build.moved).toBe(true);
    expect(buildBulk(rows.slice(1), '2026-12', [card]).moved).toBe(false);
  });

  it('starts a plan in the middle when the parcels say 3/10', () => {
    const build = buildBulk(
      [row({ kind: 'INSTALLMENT', amount: '1000', installments: '3 / 10' })],
      '2026-12',
    );
    expect(build.entries[0]).toMatchObject({
      installments: 10,
      firstInstallment: 3,
      paidWithId: null,
      afterClosing: false,
    });
    expect(
      buildBulk(
        [row({ kind: 'INSTALLMENT', amount: '1000', installments: '11/10' })],
        '2026-12',
      ).missing,
    ).not.toEqual({});
  });

  it('says what is missing in each row by its key', () => {
    const noCategory = row({ categoryId: null });
    const noAmount = row({ amount: '' });
    const build = buildBulk([row(), noCategory, noAmount], '2026-12');

    expect(build.entries).toHaveLength(1);
    expect(build.sides.expense.cents).toBe(16480);
    expect(build.missing).toEqual({
      [noCategory.key]: 'Escolha a categoria',
      [noAmount.key]: 'Informe o valor',
    });
    expect(bulkStatus(build)).toBe(BULK_TEXTS.fix);
  });

  it('asks for at least one row', () => {
    expect(bulkStatus(buildBulk([emptyBulkRow('a')], '2026-12'))).toBe(
      BULK_TEXTS.nothing,
    );
  });

  it('builds an income from a row of that side, without asking for a category', () => {
    const build = buildBulk(
      [
        row(),
        row({
          side: 'income',
          name: 'Salário',
          amount: '4.200,00',
          categoryId: null,
        }),
      ],
      '2026-12',
    );

    expect(build.missing).toEqual({});
    expect(build.entries).toHaveLength(1);
    expect(build.incomes).toEqual([
      {
        name: 'Salário',
        month: '2026-12',
        amountCents: 420000,
        memberId: null,
      },
    ]);
    expect(build.sides.income).toEqual({ count: 1, cents: 420000 });
    expect(bulkStatus(build)).toBeNull();
  });

  it('counts in words, by side', () => {
    const spent = buildBulk([row()], '2026-12');
    const got = buildBulk(
      [row({ side: 'income' }), row({ side: 'income' })],
      '2026-12',
    );
    const both = buildBulk(
      [row(), row({ side: 'income', amount: '10' })],
      '2026-12',
    );

    expect(bulkSummary(spent)).toBe('1 gasto');
    expect(bulkSummary(got)).toBe('2 entradas');
    expect(bulkSummary(both)).toBe('2 lançamentos');
    expect(bulkSummary(buildBulk([], '2026-12'))).toBe('0 lançamentos');
    expect(bulkTotals(both)).toBe(
      `1 gasto · ${formatCents(spent.sides.expense.cents)} · 1 entrada · ${formatCents(1000)}`,
    );
  });
});

describe('rowsFromPaste', () => {
  it('reads rows copied from a spreadsheet, in any column order', () => {
    const rows = rowsFromPaste(
      'Feira\t12\tMercado\t82,40\nFarmácia\t\tsaude\tR$ 35,00\n45,90\tPadaria',
      CATEGORIES,
      newKey,
    );

    expect(rows).toMatchObject([
      { name: 'Feira', amount: '82,40', categoryId: 'market', day: '12' },
      { name: 'Farmácia', amount: '35,00', categoryId: 'health', day: '' },
      { name: 'Padaria', amount: '45,90', categoryId: null, day: '' },
    ]);
    expect(new Set(rows?.map((item) => item.key)).size).toBe(3);
  });

  it('takes a whole number as the value when there is no day beside it', () => {
    expect(rowsFromPaste('Uber\t40', CATEGORIES, newKey)).toMatchObject([
      { name: 'Uber', amount: '40,00', day: '' },
    ]);
  });

  it('takes the only number of a row as the value even when it looks like a day', () => {
    expect(
      rowsFromPaste(
        'Mercado\t150,00\nPadaria\t20\nUber\t18',
        CATEGORIES,
        newKey,
      ),
    ).toMatchObject([
      { name: 'Mercado', amount: '150,00', day: '' },
      { name: 'Padaria', amount: '20,00', day: '' },
      { name: 'Uber', amount: '18,00', day: '' },
    ]);
    expect(rowsFromPaste('Feira\t12\t20', CATEGORIES, newKey)).toMatchObject([
      { name: 'Feira', amount: '20,00', day: '12' },
    ]);
  });

  it('reads a date as the day, never as the name', () => {
    expect(
      rowsFromPaste('15/03/2026\tMercado\t150,00', CATEGORIES, newKey),
    ).toMatchObject([
      { name: 'Mercado', amount: '150,00', day: '15', categoryId: 'market' },
    ]);
    expect(
      rowsFromPaste('05/03\tPadaria\t9,50', CATEGORIES, newKey),
    ).toMatchObject([{ name: 'Padaria', day: '5' }]);
  });

  it('reads 3/10 as a purchase already on its third instalment', () => {
    const rows = rowsFromPaste('3/10\tSofá\t3.000,00', CATEGORIES, newKey);
    expect(rows).toMatchObject([
      { name: 'Sofá', amount: '3.000,00', kind: 'INSTALLMENT', day: '' },
    ]);
    expect(
      buildBulk(
        (rows ?? []).map((item) => ({ ...item, categoryId: 'market' })),
        '2026-12',
      ).entries[0],
    ).toMatchObject({ installments: 10, firstInstallment: 3 });
  });

  it('stops at the most rows one launch takes', () => {
    const many = Array.from(
      { length: BULK_LIMITS.maxRows + 5 },
      (_, at) => `Gasto ${at}\t10,00`,
    ).join('\n');
    expect(rowsFromPaste(many, CATEGORIES, newKey)).toHaveLength(
      BULK_LIMITS.maxRows,
    );
  });

  it('leaves ordinary text for the field it was pasted in', () => {
    expect(rowsFromPaste('Feira da semana', CATEGORIES, newKey)).toBeNull();
    expect(rowsFromPaste('a\tb\nc\td', CATEGORIES, newKey)).toBeNull();
  });
});
