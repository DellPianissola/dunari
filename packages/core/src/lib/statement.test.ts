import type {
  CategoryView,
  ExpenseView,
  IncomeView,
} from '@dunari/contracts/ledger';
import { packed, workbookOf } from '../../testing/workbook';
import { emptyBulkRow } from './bulkEntries';
import { BULK_LIMITS, LEDGER_LIMITS, STATEMENT_LIMITS } from './limits';
import { parseCents } from './money';
import {
  importStatement,
  statementFile,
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

const bytes = (text: string) => new TextEncoder().encode(text);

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
      flipped: true,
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
    incomes: [] as IncomeView[],
    room: BULK_LIMITS.maxRows,
    newKey: keys(),
  };

  it('turns every line into a row, the ones of another month carrying it', () => {
    const { rows, left } = statementRows(lines, input);
    expect(rows).toEqual([
      expect.objectContaining({
        name: 'Compra no debito MERCADO BOM',
        amount: '152,30',
        day: '5',
        kind: 'ONE_OFF',
        categoryId: 'market',
        side: 'expense',
      }),
      expect.objectContaining({
        side: 'income',
        name: 'Salario',
        amount: '6.500,00',
        categoryId: null,
      }),
      expect.objectContaining({
        side: 'expense',
        name: 'Padaria',
        day: '30',
        month: '2026-11',
      }),
    ]);
    expect(rows[0].month).toBeUndefined();
    expect(left).toEqual({ unread: 0, typed: 0, repeated: 0, over: 0 });
  });

  it('leaves out an income the month already has', () => {
    const [, got] = statementRows(lines, input).rows;
    const { rows, left } = statementRows(lines, {
      ...input,
      incomes: [
        {
          id: 'i',
          deleted: false,
          name: got.name.toUpperCase(),
          month: '2026-12',
          amountCents: parseCents(got.amount) ?? 0,
          memberId: null,
        },
      ],
    });
    expect(rows.map(({ side }) => side)).toEqual(['expense', 'expense']);
    expect(left.repeated).toBe(1);
  });

  it('brings the payment of a card statement as an income', () => {
    const card = readStatement(
      'date,title,amount\n2026-12-01,Uber,20.00\n2026-12-02,iFood,35.50\n2026-12-03,Pagamento recebido,-900.00',
    );
    const { rows, left } = statementRows(card ?? NONE, input);
    expect(rows.map(({ name, side }) => [name, side])).toEqual([
      ['Uber', 'expense'],
      ['iFood', 'expense'],
      ['Pagamento recebido', 'income'],
    ]);
    expect(left.repeated).toBe(0);
  });

  it.each([
    ['whose name is in the line', 'Pix enviado Moradia dezembro', 'home'],
    ['of a past expense named inside the line', 'UBER *TRIP 1234', 'ride'],
    ['kept for what fits nowhere', 'Pagamento XPTO', 'other'],
  ])('fills the category %s', (_, memo, categoryId) => {
    const { rows } = statementRows(
      { unread: 0, lines: [{ month: '2026-12', day: 3, cents: -100, memo }] },
      {
        ...input,
        categories: [
          ...CATEGORIES,
          category('ride', 'Transporte'),
          category('other', 'Outros'),
        ],
        expenses: [
          expense({ id: 'u', name: 'Uber', categoryId: 'ride' }),
          expense({ id: 'x', name: 'XP', categoryId: 'home' }),
        ],
      },
    );
    expect(rows[0].categoryId).toBe(categoryId);
  });

  it('leaves the category empty when the space has no fallback one', () => {
    const { rows } = statementRows(
      {
        unread: 0,
        lines: [{ month: '2026-12', day: 3, cents: -100, memo: 'XPTO' }],
      },
      input,
    );
    expect(rows[0].categoryId).toBeNull();
  });

  it('leaves out what is already typed in the grid', () => {
    const first = statementRows(lines, input);
    const again = statementRows(lines, { ...input, typed: first.rows });
    expect(again.rows).toEqual([]);
    expect(again.left).toMatchObject({
      typed: first.rows.length,
      repeated: 0,
    });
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
    expect(rows.map(({ side }) => side)).toEqual(['income', 'expense']);
    expect(left.repeated).toBe(1);
  });

  it('checks a line against the month of its own date, not the open one', () => {
    const padaria = { name: 'Padaria', totalCents: 4000, day: 30 };
    const inNovember = statementRows(lines, {
      ...input,
      expenses: [expense({ ...padaria, startMonth: '2026-11' })],
    });
    const inDecember = statementRows(lines, {
      ...input,
      expenses: [expense({ ...padaria, startMonth: '2026-12' })],
    });
    expect(inNovember.rows.map(({ name }) => name)).not.toContain('Padaria');
    expect(inDecember.rows.map(({ name }) => name)).toContain('Padaria');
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
    expect(left.over).toBe(3);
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
  const NOTHING_LEFT = { unread: 0, typed: 0, repeated: 0, over: 0 };
  const of = (expenses: number, incomes: number) => [
    ...Array.from({ length: expenses }, (_, at) => emptyBulkRow(`e${at}`)),
    ...Array.from({ length: incomes }, (_, at) => ({
      ...emptyBulkRow(`i${at}`),
      side: 'income' as const,
    })),
  ];

  it('says how many came on each side and why the others did not', () => {
    expect(
      statementSummary(
        of(3, 1).map((row, at) =>
          at < 2 ? { ...row, month: '2026-11' } : row,
        ),
        { ...NOTHING_LEFT, repeated: 1 },
      ),
    ).toBe(
      '3 gastos e 1 entrada do extrato. 2 vão para outro mês. De fora: 1 já lançado.',
    );
    expect(
      statementSummary(
        [{ ...emptyBulkRow('a'), month: '2026-11' }],
        NOTHING_LEFT,
      ),
    ).toBe('1 gasto do extrato. 1 vai para outro mês.');
    expect(statementSummary(of(1, 0), NOTHING_LEFT)).toBe(
      '1 gasto do extrato.',
    );
    expect(statementSummary(of(0, 2), NOTHING_LEFT)).toBe(
      '2 entradas do extrato.',
    );
    expect(statementSummary([], { ...NOTHING_LEFT, over: 4 })).toBe(
      'Nenhum lançamento do extrato. De fora: 4 além do limite da grade.',
    );
    expect(statementSummary(of(1, 0), { ...NOTHING_LEFT, unread: 2 })).toBe(
      '1 gasto do extrato. De fora: 2 que não deu para ler.',
    );
  });
});

describe('importStatement', () => {
  const input = {
    month: '2026-12',
    categories: CATEGORIES,
    expenses: [] as ExpenseView[],
    incomes: [] as IncomeView[],
    newKey: keys(),
  };
  const typed = { ...emptyBulkRow('typed'), name: 'Feira', amount: '10,00' };

  it.each([
    ['has no statement', bytes('qualquer texto'), STATEMENT_TEXTS.unreadable],
    ['is a PDF', bytes('%PDF-1.7 ...'), STATEMENT_TEXTS.pdf],
    [
      'is a sheet of the old kind',
      Uint8Array.of(0xd0, 0xcf, 0x11, 0xe0, 0xa1),
      STATEMENT_TEXTS.oldSheet,
    ],
    ['could not be opened', new Uint8Array(0), STATEMENT_TEXTS.unopened],
    [
      'is a workbook with no table of dates and amounts',
      workbookOf({ Notas: [['Olá'], ['nada aqui']] }),
      STATEMENT_TEXTS.unreadable,
    ],
    [
      'is a zip of something else',
      packed({ 'a.txt': 'oi' }),
      STATEMENT_TEXTS.unreadable,
    ],
  ])(
    'says why when the file %s, and leaves the grid alone',
    async (_, file, note) => {
      expect(await importStatement(file, { ...input, rows: [typed] })).toEqual({
        rows: null,
        note,
      });
    },
  );

  it('says so when the positive side was taken as the spending', async () => {
    const card = bytes(
      'date,title,amount\n2026-12-01,Uber,20.00\n2026-12-02,iFood,35.50\n2026-12-03,Pagamento recebido,-900.00',
    );
    const account = bytes(
      'Data;Histórico;Valor\n05/12/2026;Feira;-10,00\n06/12/2026;Pix;10,00',
    );
    expect((await importStatement(card, { ...input, rows: [] })).note).toBe(
      `2 gastos e 1 entrada do extrato. ${STATEMENT_TEXTS.flipped}`,
    );
    expect((await importStatement(account, { ...input, rows: [] })).note).toBe(
      '1 gasto e 1 entrada do extrato.',
    );
  });

  it('refuses a file over the limit, told by its size or by its bytes', async () => {
    const big = { size: STATEMENT_LIMITS.maxBytes + 1, arrayBuffer: jest.fn() };
    expect(await statementFile(big)).toBe('tooBig');
    expect(big.arrayBuffer).not.toHaveBeenCalled();
    expect(
      await statementFile({
        size: 3,
        arrayBuffer: () => Promise.reject(new Error('gone')),
      }),
    ).toEqual(new Uint8Array(0));
    for (const file of [
      'tooBig' as const,
      new Uint8Array(STATEMENT_LIMITS.maxBytes + 1),
    ]) {
      expect(await importStatement(file, { ...input, rows: [typed] })).toEqual({
        rows: null,
        note: STATEMENT_TEXTS.tooBig,
      });
    }
  });

  it('reads the workbook a bank exports, past its heading, without the daily balance or a repeated header', async () => {
    const file = workbookOf({
      Extrato: [
        [null, 'Extrato de conta corrente'],
        [null, 'Cliente:', 'Fulano de Tal'],
        [],
        [null, 'Data e hora', 'Categoria', 'Transação', 'Descrição', 'Valor'],
        [
          null,
          '30/11/2026 07:01',
          'Salário',
          'Portabilidade',
          'Pagamento recebido',
          'R$ 4.200,00',
        ],
        [
          null,
          '01/12/2026 16:09',
          'Casa',
          'Pagamento de boleto',
          'Construtora Sousa',
          '-R$ 1.024,70',
        ],
        [null, '01/12/2026 23:59', null, null, 'Saldo Diário', 'R$ 799,73'],
        [null, 46362.7, 'Contas', 'Pagamento de boleto', 'Nubank', -61.95],
        [null, '03/12/2026 23:59', null, null, 'Saldo Diário', 1737.78],
        [null, 'Data e hora', 'Categoria', 'Transação', 'Descrição', 'Valor'],
        [
          null,
          '18/12/2026 08:59',
          'Salário',
          'Portabilidade',
          'Pagamento recebido',
          2090.04,
        ],
        [],
        [null, 'Ouvidoria: 0800'],
      ],
    });
    const { rows, note } = await importStatement(file, { ...input, rows: [] });
    expect(
      rows?.map(({ name, amount, day, side }) => [name, amount, day, side]),
    ).toEqual([
      ['Pagamento recebido', '4.200,00', '30', 'income'],
      ['Construtora Sousa', '1.024,70', '1', 'expense'],
      ['Nubank', '61,95', '6', 'expense'],
      ['Pagamento recebido', '2.090,04', '18', 'income'],
    ]);
    expect(rows?.map(({ month }) => month)).toEqual([
      '2026-11',
      undefined,
      undefined,
      undefined,
    ]);
    expect(note).toBe(
      '2 gastos e 2 entradas do extrato. 1 vai para outro mês.',
    );
  });

  it('puts the lines after what was typed and drops the blank rows', async () => {
    const { rows, note } = await importStatement(bytes(OFX), {
      ...input,
      rows: [typed, emptyBulkRow('blank')],
    });
    expect(rows?.map((row) => row.name)).toEqual([
      'Feira',
      'Compra no debito MERCADO BOM',
      'Salario',
      'Padaria',
    ]);
    expect(note).toBe('2 gastos e 1 entrada do extrato. 1 vai para outro mês.');
  });

  it('leaves the grid alone when nothing new came, and still says why', async () => {
    const first = await importStatement(bytes(OFX), { ...input, rows: [] });
    const { rows, note } = await importStatement(bytes(OFX), {
      ...input,
      rows: first.rows ?? [],
    });
    expect(rows).toBeNull();
    expect(note).toBe('Nenhum lançamento do extrato. De fora: 3 já na grade.');
  });

  it('stops at the room the typed rows leave', async () => {
    const full = Array.from({ length: BULK_LIMITS.maxRows }, (_, at) => ({
      ...typed,
      key: `row-${at}`,
    }));
    expect(await importStatement(bytes(OFX), { ...input, rows: full })).toEqual(
      {
        rows: null,
        note: 'Nenhum lançamento do extrato. De fora: 3 além do limite da grade.',
      },
    );
  });
});
