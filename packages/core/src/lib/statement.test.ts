import type { CategoryView, ExpenseView } from '@dunari/contracts/ledger';
import { emptyBulkRow } from './bulkEntries';
import { BULK_LIMITS, LEDGER_LIMITS } from './limits';
import {
  importStatement,
  readStatement,
  STATEMENT_TEXTS,
  statementRows,
  statementSummary,
} from './statement';

const OFX = `OFXHEADER:100
DATA:OFXSGML
CHARSET:1252

<OFX>
<BANKMSGSRSV1><STMTTRNRS><STMTRS>
<BANKTRANLIST>
<STMTTRN>
<TRNTYPE>DEBIT
<DTPOSTED>20261205120000[-3:BRT]
<TRNAMT>-152.30
<FITID>1
<MEMO>Compra no debito   MERCADO BOM
</STMTTRN>
<STMTTRN><TRNTYPE>CREDIT</TRNTYPE><DTPOSTED>20261206</DTPOSTED><TRNAMT>6500.00</TRNAMT><MEMO>Salario</MEMO></STMTTRN>
<STMTTRN>
<TRNTYPE>DEBIT
<DTPOSTED>20261130
<TRNAMT>-40,00
<NAME>Padaria
</STMTTRN>
</BANKTRANLIST>
</STMTRS></STMTTRNRS></BANKMSGSRSV1>
</OFX>`;

const category = (id: string, name: string): CategoryView => ({
  id,
  name,
  color: 'sand',
  icon: 'cart',
  position: 0,
  archived: false,
  deleted: false,
});

const expense = (patch: Partial<ExpenseView>): ExpenseView => ({
  id: 'e1',
  name: 'Aluguel',
  categoryId: 'home',
  spentById: null,
  startMonth: '2026-12',
  day: null,
  kind: 'ONE_OFF',
  totalCents: 100000,
  installments: null,
  firstInstallment: null,
  paidWithId: null,
  afterClosing: false,
  endMonth: null,
  deleted: false,
  ...patch,
});

const keys = () => {
  let next = 0;
  return () => `k${(next += 1)}`;
};

const CATEGORIES = [category('market', 'Mercado'), category('home', 'Moradia')];

describe('readStatement', () => {
  it('reads an OFX, with or without closing tags, in cents and with the sign', () => {
    expect(readStatement(OFX)?.lines).toEqual([
      {
        month: '2026-12',
        day: 5,
        cents: -15230,
        memo: 'Compra no debito MERCADO BOM',
      },
      { month: '2026-12', day: 6, cents: 650000, memo: 'Salario' },
      { month: '2026-11', day: 30, cents: -4000, memo: 'Padaria' },
    ]);
  });

  it('reads a CSV by its header, and takes the side with more lines as what was spent', () => {
    expect(
      readStatement(
        'Data;Histórico;Valor\n05/12/2026;"Mercado; Bom";-1.152,30\n06/12/2026;Salário;6500,00\n',
      )?.lines,
    ).toEqual([
      { month: '2026-12', day: 5, cents: -115230, memo: 'Mercado; Bom' },
      { month: '2026-12', day: 6, cents: 650000, memo: 'Salário' },
    ]);
    expect(
      readStatement('date,title,amount\n2026-12-05,Uber,23.9\n')?.lines,
    ).toEqual([{ month: '2026-12', day: 5, cents: -2390, memo: 'Uber' }]);
  });

  it.each([
    '',
    'qualquer texto',
    'Nome;Idade\nAna;30',
    'Data;Histórico;Valor\n',
    'Data;Histórico;Valor\n32/13/2026;Feira;10,00',
  ])('finds no statement in %p', (text) => {
    expect(readStatement(text)).toBeNull();
  });

  it('skips the line it cannot read, counts it and keeps the others', () => {
    expect(
      readStatement(
        'Data,Descrição,Valor\n05/12/2026,Feira,abc\n06/12/2026,Pão,"10,00"',
      ),
    ).toEqual({
      unread: 1,
      lines: [{ month: '2026-12', day: 6, cents: -1000, memo: 'Pão' }],
    });
  });

  const amount = (text: string) =>
    readStatement(
      `Data;Histórico;Valor\n05/12/2026;Feira;${text}\n06/12/2026;Pão;-1,00`,
    )?.lines.find(({ memo }) => memo === 'Feira')?.cents;

  it.each([
    ['-50,00', -5000],
    ['−50,00', -5000],
    ['50,00-', -5000],
    ['(50,00)', -5000],
    ['R$ -1.234,56', -123456],
    ['-1,234.56', -123456],
    ['-1.234', -123400],
    ['-12.5', -1250],
    ['-7', -700],
  ])('reads the amount %p as %p cents', (text, cents) => {
    expect(amount(text)).toBe(cents);
  });

  it.each(['0,00', '(50,00', '-1,234', 'abc', '', '-99999999999,00'])(
    'refuses the amount %p',
    (text) => {
      expect(amount(text)).toBeUndefined();
    },
  );

  const date = (text: string) => {
    const [found] =
      readStatement(`Data;Histórico;Valor\n${text};Feira;-1,00`)?.lines ?? [];
    return found ? `${found.month}-${found.day}` : null;
  };

  it.each([
    ['05/12/2026', '2026-12-5'],
    ['5/12/26', '2026-12-5'],
    ['05.12.2026', '2026-12-5'],
    ['05-12-2026', '2026-12-5'],
    ['05/12/2026 10:30', '2026-12-5'],
    ['2026/12/05', '2026-12-5'],
    ['2026-12-05T10:30:00', '2026-12-5'],
    ['31/02/2026', null],
    ['05/13/2026', null],
  ])('reads the date %p as %p', (text, read) => {
    expect(date(text)).toBe(read);
  });

  it('finds the header after the lines the bank puts on top, split by tabs', () => {
    expect(
      readStatement(
        'Extrato de conta\nPeríodo: dezembro\nData\tHistórico\tValor\n05/12/2026\tFeira\t-10,00',
      )?.lines,
    ).toEqual([{ month: '2026-12', day: 5, cents: -1000, memo: 'Feira' }]);
  });

  it('takes the column that is neither date nor amount as the name', () => {
    expect(
      readStatement('Data;Loja;Valor\n05/12/2026;Feira;-10,00')?.lines[0].memo,
    ).toBe('Feira');
  });

  it('keeps a quote typed twice inside quotes', () => {
    expect(
      readStatement('Data;Histórico;Valor\n05/12/2026;"Bar ""do Zé""";-10,00')
        ?.lines[0].memo,
    ).toBe('Bar "do Zé"');
  });

  it('turns the entities of an OFX back into characters', () => {
    expect(
      readStatement(
        '<STMTTRN><DTPOSTED>20261205<TRNAMT>-10.00<MEMO>LOJA &amp; CIA',
      )?.lines[0].memo,
    ).toBe('LOJA & CIA');
  });

  it('keeps the signs when half of the lines left the account', () => {
    expect(
      readStatement(
        'Data;Histórico;Valor\n05/12/2026;Feira;-10,00\n06/12/2026;Pix;10,00',
      )?.lines.map(({ cents }) => cents),
    ).toEqual([-1000, 1000]);
  });
});

describe('statementRows', () => {
  const NONE = { lines: [], unread: 0 };
  const lines = readStatement(OFX) ?? NONE;
  const input = {
    month: '2026-12',
    categories: CATEGORIES,
    expenses: [] as ExpenseView[],
    room: BULK_LIMITS.maxRows,
    newKey: keys(),
  };

  it('turns what left the account in the month into lines, and counts the rest', () => {
    const { rows, left } = statementRows(lines, input);
    expect(rows).toEqual([
      expect.objectContaining({
        name: 'Compra no debito MERCADO BOM',
        amount: '152,30',
        day: '5',
        kind: 'ONE_OFF',
        categoryId: null,
      }),
    ]);
    expect(left).toEqual({
      unread: 0,
      otherMonth: 1,
      incoming: 1,
      repeated: 0,
      over: 0,
    });
  });

  it('counts the payment of a card statement as incoming', () => {
    const card = readStatement(
      'date,title,amount\n2026-12-01,Uber,20.00\n2026-12-02,iFood,35.50\n2026-12-03,Pagamento recebido,-900.00',
    );
    const { rows, left } = statementRows(card ?? NONE, input);
    expect(rows.map((row) => row.name)).toEqual(['Uber', 'iFood']);
    expect(left.incoming).toBe(1);
  });

  it('gives the category the same name had before, when it is still offered', () => {
    const { rows } = statementRows(lines, {
      ...input,
      expenses: [
        expense({
          id: 'old',
          name: 'compra no débito mercado bom',
          startMonth: '2026-10',
          categoryId: 'market',
        }),
        expense({ id: 'gone', name: 'Padaria', categoryId: 'archived' }),
      ],
    });
    expect(rows[0].categoryId).toBe('market');
  });

  it('leaves out what is already in the month with the same name, amount and day', () => {
    const { rows, left } = statementRows(lines, {
      ...input,
      expenses: [
        expense({
          name: 'Compra no debito MERCADO BOM',
          totalCents: 15230,
          day: 5,
        }),
      ],
    });
    expect(rows).toEqual([]);
    expect(left.repeated).toBe(1);
  });

  const MARKET = {
    name: 'Compra no debito MERCADO BOM',
    totalCents: 15230,
    day: 5,
  };
  it.each([
    [
      'went to the next statement of a card',
      expense({ ...MARKET, startMonth: '2027-01', afterClosing: true }),
      1,
    ],
    [
      'repeats every month since before',
      expense({ ...MARKET, kind: 'RECURRING', startMonth: '2026-01' }),
      1,
    ],
    [
      'is of the next month and was not moved',
      expense({ ...MARKET, startMonth: '2027-01' }),
      0,
    ],
    ['was deleted', expense({ ...MARKET, deleted: true }), 0],
  ])('counts as launched what %s', (_, saved, repeated) => {
    const { left } = statementRows(lines, {
      ...input,
      expenses: [saved],
    });
    expect(left.repeated).toBe(repeated);
  });

  it('takes the category of the latest expense with that name', () => {
    const named = (id: string, startMonth: string, categoryId: string) =>
      expense({ id, name: MARKET.name, startMonth, categoryId });
    const { rows } = statementRows(lines, {
      ...input,
      expenses: [
        named('new', '2026-11', 'home'),
        named('old', '2026-09', 'market'),
      ],
    });
    expect(rows[0].categoryId).toBe('home');
  });

  it('gives each line what the last row of the grid had, but its own day', () => {
    const previous = {
      ...emptyBulkRow('last'),
      paidWithId: 'card',
      spentBy: 'bia',
      day: '9',
    };
    const { rows } = statementRows(lines, { ...input, previous });
    expect(rows[0]).toMatchObject({
      paidWithId: 'card',
      spentBy: 'bia',
      day: '5',
    });
  });

  it('brings nothing when the grid has no room', () => {
    const { rows, left } = statementRows(lines, { ...input, room: 0 });
    expect(rows).toEqual([]);
    expect(left.over).toBe(1);
  });

  it('cuts the name to what the API takes and stops at the room left in the grid', () => {
    const long = 'x'.repeat(LEDGER_LIMITS.nameMaxLength + 5);
    const many = readStatement(
      `Data;Histórico;Valor\n01/12/2026;${long};-1,00\n02/12/2026;B;-2,00\n03/12/2026;C;-3,00`,
    );
    const { rows, left } = statementRows(many ?? NONE, { ...input, room: 2 });
    expect(rows).toHaveLength(2);
    expect(rows[0].name).toHaveLength(LEDGER_LIMITS.nameMaxLength);
    expect(left.over).toBe(1);
  });
});

describe('statementSummary', () => {
  it('says how many came and why the others did not', () => {
    expect(
      statementSummary(3, {
        unread: 0,
        otherMonth: 2,
        incoming: 1,
        repeated: 1,
        over: 0,
      }),
    ).toBe(
      '3 gastos do extrato. De fora: 2 de outro mês, 1 entrada, 1 já lançado.',
    );
    expect(
      statementSummary(1, {
        unread: 0,
        otherMonth: 0,
        incoming: 0,
        repeated: 0,
        over: 0,
      }),
    ).toBe('1 gasto do extrato.');
    expect(
      statementSummary(0, {
        unread: 0,
        otherMonth: 0,
        incoming: 2,
        repeated: 0,
        over: 4,
      }),
    ).toBe(
      'Nenhum gasto do extrato. De fora: 2 entradas, 4 além do limite da grade.',
    );
    expect(
      statementSummary(1, {
        unread: 2,
        otherMonth: 0,
        incoming: 0,
        repeated: 0,
        over: 0,
      }),
    ).toBe('1 gasto do extrato. De fora: 2 que não deu para ler.');
  });
});

describe('importStatement', () => {
  const input = {
    month: '2026-12',
    categories: CATEGORIES,
    expenses: [] as ExpenseView[],
    newKey: keys(),
  };
  const typed = { ...emptyBulkRow('typed'), name: 'Feira', amount: '10,00' };

  it('says so when the file has no statement and leaves the grid alone', () => {
    expect(
      importStatement('qualquer texto', { ...input, rows: [typed] }),
    ).toEqual({ rows: null, note: STATEMENT_TEXTS.unreadable });
  });

  it('puts the lines after what was typed and drops the blank rows', () => {
    const { rows, note } = importStatement(OFX, {
      ...input,
      rows: [typed, emptyBulkRow('blank')],
    });
    expect(rows?.map((row) => row.name)).toEqual([
      'Feira',
      'Compra no debito MERCADO BOM',
    ]);
    expect(note).toBe(
      '1 gasto do extrato. De fora: 1 de outro mês, 1 entrada.',
    );
  });

  it('leaves the grid alone when nothing new came, and still says why', () => {
    const { rows, note } = importStatement(OFX, {
      ...input,
      month: '2026-08',
      rows: [typed],
    });
    expect(rows).toBeNull();
    expect(note).toBe('Nenhum gasto do extrato. De fora: 3 de outro mês.');
  });

  it('stops at the room the typed rows leave', () => {
    const full = Array.from({ length: BULK_LIMITS.maxRows }, (_, at) => ({
      ...typed,
      key: `row-${at}`,
    }));
    expect(importStatement(OFX, { ...input, rows: full })).toEqual({
      rows: null,
      note: 'Nenhum gasto do extrato. De fora: 1 de outro mês, 1 entrada, 1 além do limite da grade.',
    });
  });
});
