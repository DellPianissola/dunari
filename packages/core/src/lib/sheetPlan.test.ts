import { _, monthSheet } from '../../testing/monthSheet';
import { planImport } from './sheetPlan';
import { readSheets, type Sheet } from './sheetRead';

describe('planImport', () => {
  const sheets = [monthSheet('Março'), monthSheet('Abril')];
  sheets[1].rows[9][3] = '(4/10)';
  sheets[1].rows[11][3] = '(31/48)';
  sheets[1].rows[6][15] = 700;
  const plan = planImport(readSheets(sheets, 2026), '2026-03');

  it('turns the same purchase across months into one installment plan', () => {
    const notebook = plan.expenses.filter((item) =>
      item.fields.name.startsWith('Notebook'),
    );
    expect(notebook).toEqual([
      {
        category: 'Eletrônicos',
        fields: {
          name: 'Notebook',
          spentById: null,
          startMonth: '2026-03',
          day: 5,
          kind: 'INSTALLMENT',
          totalCents: 400000,
          installments: 10,
          firstInstallment: 3,
          paidWithId: null,
          afterClosing: false,
          endMonth: null,
        },
      },
    ]);
  });

  it('keeps a plan longer than the limit as one expense per month', () => {
    expect(
      plan.expenses
        .filter((item) => item.fields.name.startsWith('Carro'))
        .map((item) => [
          item.fields.name,
          item.fields.startMonth,
          item.fields.kind,
        ]),
    ).toEqual([
      ['Carro (30/48)', '2026-03', 'ONE_OFF'],
      ['Carro (31/48)', '2026-04', 'ONE_OFF'],
    ]);
  });

  it('keeps fixed and debit rows as they were, month by month', () => {
    expect(
      plan.expenses.filter((item) => item.fields.name === 'Internet'),
    ).toHaveLength(2);
    expect(plan.incomes).toHaveLength(4);
    expect(plan.categories[0]).toBe('Contas');
    expect(plan.categories).toContain('Uber/transporte');
  });

  it('makes a goal for each stretch of the same investment, done up to today', () => {
    expect(plan.goals).toEqual([
      {
        fields: {
          name: 'Tesouro',
          fixedCents: 50000,
          percentBps: 0,
          startMonth: '2026-03',
          endMonth: '2026-03',
        },
        done: [{ month: '2026-03', amountCents: 50000 }],
      },
      {
        fields: {
          name: 'Tesouro',
          fixedCents: 70000,
          percentBps: 0,
          startMonth: '2026-04',
          endMonth: null,
        },
        done: [],
      },
    ]);
  });

  it('keeps two equal purchases of the same month apart', () => {
    const twice = monthSheet('Março');
    twice.rows.push([_, _, 'Notebook', '(3/10)', _, 5, 'Eletrônicos', 400]);
    const doubled = planImport(readSheets([twice], 2026), '2026-03');
    expect(
      doubled.expenses.filter((item) => item.fields.kind === 'INSTALLMENT'),
    ).toHaveLength(2);
  });
});

describe('planImport on a card block', () => {
  const card = (name: string, ...rows: Sheet['rows']): Sheet => ({
    name,
    rows: [['Nome', 'Parcelas', 'Categoria', 'Valor'], ...rows],
  });
  const plan = (sheets: Sheet[], today = '2026-03') =>
    planImport(readSheets(sheets, 2026), today);

  it('keeps two purchases of the same name apart when the values differ', () => {
    const { expenses } = plan([
      card(
        'Março',
        ['Amazon', '1/3', 'Casa', 50],
        ['Amazon', '1/3', 'Casa', 120],
      ),
      card(
        'Abril',
        ['Amazon', '2/3', 'Casa', 120],
        ['Amazon', '2/3', 'Casa', 50],
      ),
    ]);
    expect(expenses.map((item) => item.fields.totalCents).sort()).toEqual([
      15000, 36000,
    ]);
  });

  it('adds up the instalments when the sheet shows all of them', () => {
    const { expenses } = plan([
      card('Março', ['Sofá', '1/3', 'Casa', 33.33]),
      card('Abril', ['Sofá', '2/3', 'Casa', 33.33]),
      card('Maio', ['Sofá', '3/3', 'Casa', 33.34]),
    ]);
    expect(expenses).toHaveLength(1);
    expect(expenses[0].fields).toMatchObject({
      totalCents: 10000,
      installments: 3,
      firstInstallment: 1,
      paidWithId: null,
      afterClosing: false,
    });
  });

  it('keeps an instalment that says more than its total as it is', () => {
    const { expenses } = plan([card('Março', ['Sofá', '4/3', 'Casa', 10])]);
    expect(expenses[0].fields).toMatchObject({
      kind: 'ONE_OFF',
      name: 'Sofá (4/3)',
    });
  });

  it('files every spelling of a category under the first one', () => {
    const { expenses, categories } = plan([
      card(
        'Março',
        ['Feira', _, 'Mercado', 10],
        ['Pão', _, 'mercado', 5],
        ['Leite', _, ' MERCADO ', 7],
      ),
    ]);
    expect(categories).toEqual(['Mercado']);
    expect(expenses.map((item) => item.category)).toEqual([
      'Mercado',
      'Mercado',
      'Mercado',
    ]);
  });
});

describe('planImport on investments', () => {
  const invested = (name: string, cents: number): Sheet => ({
    name,
    rows: [['Investimentos'], ['Tesouro', cents], ['Total', cents]],
  });
  const goals = (today: string, ...sheets: Sheet[]) =>
    planImport(readSheets(sheets, 2026), today).goals.map(
      (goal) => goal.fields,
    );

  it('ends the goal of a sheet that is already in the past', () => {
    expect(
      goals('2027-02', invested('Novembro', 500), invested('Dezembro', 500)),
    ).toMatchObject([{ startMonth: '2026-11', endMonth: '2026-12' }]);
  });

  it('leaves the goal open when the sheet reaches today', () => {
    expect(
      goals('2026-12', invested('Novembro', 500), invested('Dezembro', 500)),
    ).toMatchObject([{ startMonth: '2026-11', endMonth: null }]);
  });

  it('starts another goal after a month without the investment', () => {
    expect(
      goals('2026-01', invested('Março', 500), invested('Maio', 500)),
    ).toMatchObject([
      { startMonth: '2026-03', endMonth: '2026-03' },
      { startMonth: '2026-05', endMonth: null },
    ]);
  });
});
