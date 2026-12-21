import type { CategoryView } from '@dunari/contracts/ledger';
import { monthSheet } from '../../testing/monthSheet';
import {
  CREATE_CATEGORY,
  IMPORT_TEXTS,
  importCounts,
  importDrafts,
  importSummary,
  importTotal,
  monthSpan,
  resolveChoices,
  suggestChoices,
} from './sheetImport';
import { planImport } from './sheetPlan';
import { readSheets } from './sheetRead';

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

let ids = 0;
const newId = () => `id-${(ids += 1)}`;
beforeEach(() => {
  ids = 0;
});

describe('importDrafts', () => {
  const categories = [
    category('market', 'Mercado', 0),
    category('transport', 'Transporte', 1),
    category('health', 'Saúde', 2),
    category('bills', 'Contas', 3),
    category('fun', 'Lazer', 4),
    category('other', 'Outros', 5),
  ];
  const plan = planImport(readSheets([monthSheet('Março')], 2026), '2026-03');
  const choices = suggestChoices(plan.categories, categories);
  const nothing = { expenses: [], incomes: [], goals: [] };

  it('matches the categories it knows and offers to create the rest', () => {
    expect(choices.Mercado).toEqual({ use: 'market' });
    expect(choices['Uber/transporte']).toEqual({ use: 'transport' });
    expect(choices['Saúde']).toEqual({ use: 'health' });
    expect(choices['Eletrônicos']).toEqual({
      create: {
        name: 'Eletrônicos',
        color: 'copper',
        icon: 'dots',
        archived: false,
      },
    });
    expect(choices.Pet).toMatchObject({ create: { color: 'teal' } });
  });

  it('creates the categories first, then everything that uses them', () => {
    const { drafts, counts } = importDrafts(
      plan,
      choices,
      nothing,
      { withGoals: true },
      newId,
    );

    expect(counts).toEqual({
      expenses: 8,
      incomes: 2,
      goals: 1,
      categories: 2,
      duplicates: 0,
    });
    expect(drafts.slice(0, 2).map((draft) => draft.type)).toEqual([
      'category.put',
      'category.put',
    ]);
    const pet = drafts.find(
      (draft) => draft.type === 'category.put' && draft.data.name === 'Pet',
    );
    expect(drafts).toContainEqual(
      expect.objectContaining({
        type: 'expense.put',
        data: expect.objectContaining({ name: 'Ração', categoryId: pet?.id }),
      }),
    );
    const goal = drafts.find((draft) => draft.type === 'goal.put');
    expect(drafts.at(-1)).toMatchObject({
      type: 'contribution.put',
      data: { goalId: goal?.id, month: '2026-03', amountCents: 50000 },
    });
    expect(importTotal(counts)).toBe(11);
    expect(importSummary(counts)).toBe('8 gastos, 2 entradas, 1 meta');
  });

  it('leaves the goals out when asked', () => {
    const { drafts, counts } = importDrafts(
      plan,
      choices,
      nothing,
      { withGoals: false },
      newId,
    );
    expect(counts.goals).toBe(0);
    expect(drafts.some((draft) => draft.type.startsWith('goal'))).toBe(false);
  });

  it('does not bring again what a first import already brought', () => {
    const first = importDrafts(
      plan,
      choices,
      nothing,
      { withGoals: true },
      newId,
    );
    const existing = {
      expenses: first.drafts.flatMap((draft) =>
        draft.type === 'expense.put'
          ? [{ ...draft.data, id: draft.id, deleted: false }]
          : [],
      ),
      incomes: first.drafts.flatMap((draft) =>
        draft.type === 'income.put'
          ? [{ ...draft.data, id: draft.id, deleted: false }]
          : [],
      ),
      goals: first.drafts.flatMap((draft) =>
        draft.type === 'goal.put'
          ? [{ ...draft.data, id: draft.id, deleted: false }]
          : [],
      ),
    };
    const again = importDrafts(
      plan,
      choices,
      existing,
      { withGoals: true },
      newId,
    );

    expect(again.drafts).toEqual([]);
    expect(again.counts).toMatchObject({ duplicates: 11, categories: 0 });
    expect(importSummary(again.counts)).toBe('');
  });

  it('skips an expense whose category has no destination', () => {
    const { Pet: _pet, ...partial } = choices;
    const { counts } = importDrafts(
      plan,
      partial,
      nothing,
      { withGoals: false },
      newId,
    );
    expect(counts.expenses).toBe(7);
  });
});

describe('importDrafts across sheets', () => {
  const nothing = { expenses: [], incomes: [], goals: [] };
  const withGoals = { withGoals: false };

  it('does not bring again an instalment plan another year already brought', () => {
    const sofa = (name: string, plan: string) => ({
      name,
      rows: [
        ['Nome', 'Parcelas', 'Categoria', 'Valor'],
        ['Sofá', plan, 'Casa', 300],
      ],
    });
    const first = planImport(
      readSheets([sofa('Novembro', '1/10'), sofa('Dezembro', '2/10')], 2026),
      '2027-01',
    );
    const choices = suggestChoices(first.categories, []);
    const { drafts } = importDrafts(first, choices, nothing, withGoals, newId);
    const brought = drafts.flatMap((draft) =>
      draft.type === 'expense.put'
        ? [{ ...draft.data, id: draft.id, deleted: false }]
        : [],
    );
    const next = planImport(
      readSheets([sofa('Janeiro', '3/10')], 2027),
      '2027-01',
    );

    expect(next.expenses[0].fields).toMatchObject({
      startMonth: '2027-01',
      firstInstallment: 3,
    });
    expect(
      importCounts(next, choices, { ...nothing, expenses: brought }, withGoals),
    ).toMatchObject({ expenses: 0, duplicates: 1 });
  });

  it('brings every row of a category written in more than one way', () => {
    const plan = planImport(
      readSheets(
        [
          {
            name: 'Março',
            rows: [
              ['Nome', 'Categoria', 'Valor'],
              ['Feira', 'Mercado', 10],
              ['Pão', 'mercado', 5],
              ['Leite', 'MERCADO', 7],
            ],
          },
        ],
        2026,
      ),
      '2026-03',
    );
    expect(
      importCounts(
        plan,
        suggestChoices(plan.categories, []),
        nothing,
        withGoals,
      ),
    ).toMatchObject({ expenses: 3, categories: 1 });
  });
});

describe('resolveChoices', () => {
  const categories = [category('market', 'Mercado', 0)];
  const names = ['Mercado', 'Pet'];

  it('follows the suggestion until the person picks', () => {
    expect(resolveChoices(names, categories, {})).toEqual(
      suggestChoices(names, categories),
    );
  });

  it('sends a category where the person picked', () => {
    expect(resolveChoices(names, categories, { Pet: 'market' }).Pet).toEqual({
      use: 'market',
    });
  });

  it('creates a category the person refused to reuse', () => {
    expect(
      resolveChoices(names, categories, {
        Mercado: CREATE_CATEGORY,
        Pet: CREATE_CATEGORY,
      }),
    ).toMatchObject({
      Mercado: { create: { name: 'Mercado' } },
      Pet: { create: { name: 'Pet' } },
    });
  });
});

describe('import texts', () => {
  it('names the stretch of months', () => {
    expect(monthSpan(['2026-03', '2026-04', '2026-12'])).toBe('MAR–DEZ');
    expect(monthSpan(['2026-03'])).toBe('MAR');
    expect(monthSpan([])).toBe('');
  });

  it('counts what stays out in words', () => {
    expect(IMPORT_TEXTS.duplicates(1)).toBe(
      '1 lançamento já estava no Dunari e fica de fora',
    );
    expect(IMPORT_TEXTS.skipped(3)).toBe(
      '3 linhas sem valor legível ficam de fora',
    );
  });
});
