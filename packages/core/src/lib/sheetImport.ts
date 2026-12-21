import type {
  CategoryFields,
  CategoryView,
  Draft,
  ExpenseFields,
  ExpenseView,
  GoalFields,
  GoalView,
  IncomeFields,
  IncomeView,
} from '@dunari/contracts/ledger';
import {
  CATEGORY_COLORS,
  CATEGORY_NAME_MAX_LENGTH,
  listedCategories,
} from './categories';
import { addMonths, shortMonth, type YearMonth } from './month';
import type { ImportPlan } from './sheetPlan';
import { counted, plainText } from './text';

export const IMPORT_TEXTS = {
  open: 'Importar planilha',
  title: 'Importar planilha',
  lead: 'Traga os lançamentos da planilha que você já usava. Nada é gravado antes de você conferir.',
  drop: 'Solte o arquivo .xlsx aqui',
  pick: 'Escolher arquivo',
  hint: 'Uma aba por mês, com os blocos de fixos, cartão, débito e entradas.',
  reading: 'Lendo a planilha…',
  unreadable: 'Não consegui ler este arquivo. Ele precisa ser um .xlsx.',
  empty: 'Não encontrei abas de mês com lançamentos nesta planilha.',
  year: 'Ano da planilha',
  yearInvalid: 'Informe o ano com quatro dígitos',
  expenses: 'Gastos',
  incomes: 'Entradas',
  goals: 'Metas',
  months: 'Meses',
  categories: 'Categorias da planilha',
  categoriesLead:
    'Escolha para onde vai cada categoria. As que não existem são criadas.',
  createNamed: (name: string) => `Criar “${name}”`,
  withGoals: 'Trazer o bloco de investimentos como metas',
  duplicates: (count: number) =>
    `${counted(count, 'lançamento já estava', 'lançamentos já estavam')} no Dunari e ${count === 1 ? 'fica' : 'ficam'} de fora`,
  skipped: (count: number) =>
    `${counted(count, 'linha', 'linhas')} sem valor legível ${count === 1 ? 'fica' : 'ficam'} de fora`,
  confirm: 'Importar',
  nothingNew: 'Nada novo para importar',
  another: 'Escolher outro arquivo',
  done: 'Importação concluída',
  doneLead: 'Os lançamentos já estão nas suas telas e seguem para o servidor.',
  close: 'Fechar',
} as const;

export const CREATE_CATEGORY = 'create';

export type CategoryChoice = { use: string } | { create: CategoryFields };

export interface ImportCounts {
  expenses: number;
  incomes: number;
  goals: number;
  categories: number;
  duplicates: number;
}

export interface ImportResult {
  drafts: Draft[];
  counts: ImportCounts;
}

export interface ImportOptions {
  withGoals: boolean;
}

export interface ExistingEntries {
  expenses: ExpenseView[];
  incomes: IncomeView[];
  goals: GoalView[];
}

const ALIASES: Record<string, string> = {
  aluguel: 'moradia',
  'ifood/restaurante': 'restaurantes',
  'uber/transporte': 'transporte',
};

export function monthSpan(months: YearMonth[]): string {
  const [first] = months;
  const last = months.at(-1);
  if (first === undefined || last === undefined) return '';
  return first === last
    ? shortMonth(first)
    : `${shortMonth(first)}–${shortMonth(last)}`;
}

export function suggestChoices(
  names: string[],
  categories: CategoryView[],
): Record<string, CategoryChoice> {
  const listed = listedCategories(categories).filter((item) => !item.archived);
  const used = new Map<string, number>(
    CATEGORY_COLORS.map((color) => [color, 0]),
  );
  listed.forEach((item) =>
    used.set(item.color, (used.get(item.color) ?? 0) + 1),
  );
  const nextColor = (): string => {
    const [color] = [...used].sort((a, b) => a[1] - b[1])[0];
    used.set(color, (used.get(color) ?? 0) + 1);
    return color;
  };
  return Object.fromEntries(
    names.map((name): [string, CategoryChoice] => {
      const key = plainText(name);
      const match = listed.find(
        (item) => plainText(item.name) === (ALIASES[key] ?? key),
      );
      return [
        name,
        match
          ? { use: match.id }
          : {
              create: {
                name: name.slice(0, CATEGORY_NAME_MAX_LENGTH),
                color: nextColor(),
                icon: 'dots',
              },
            },
      ];
    }),
  );
}

export function resolveChoices(
  names: string[],
  categories: CategoryView[],
  picked: Record<string, string>,
): Record<string, CategoryChoice> {
  const suggested = suggestChoices(names, categories);
  const created = suggestChoices(
    names.filter(
      (name) => picked[name] === CREATE_CATEGORY && 'use' in suggested[name],
    ),
    [],
  );
  return Object.fromEntries(
    names.map((name): [string, CategoryChoice] => {
      const choice = picked[name];
      if (choice === undefined) return [name, suggested[name]];
      if (choice !== CREATE_CATEGORY) return [name, { use: choice }];
      return [name, created[name] ?? suggested[name]];
    }),
  );
}

class Seen {
  private readonly left = new Map<string, number>();

  constructor(keys: string[]) {
    keys.forEach((key) => this.left.set(key, (this.left.get(key) ?? 0) + 1));
  }

  take(key: string): boolean {
    const count = this.left.get(key) ?? 0;
    if (count > 0) this.left.set(key, count - 1);
    return count > 0;
  }
}

const boughtIn = (item: Omit<ExpenseFields, 'categoryId'>): YearMonth =>
  item.kind === 'INSTALLMENT'
    ? addMonths(item.startMonth, 1 - (item.firstInstallment ?? 1))
    : item.startMonth;
const expenseKey = (item: Omit<ExpenseFields, 'categoryId'>): string =>
  [
    plainText(item.name),
    boughtIn(item),
    item.kind,
    item.totalCents,
    item.day,
    item.installments,
  ].join('|');
const incomeKey = (item: IncomeFields): string =>
  [plainText(item.name), item.month, item.amountCents].join('|');
const goalKey = (item: GoalFields): string =>
  [plainText(item.name), item.startMonth, item.fixedCents].join('|');

export function importDrafts(
  plan: ImportPlan,
  choices: Record<string, CategoryChoice>,
  existing: ExistingEntries,
  options: ImportOptions,
  newId: () => string,
): ImportResult {
  const alive = <T extends { deleted: boolean }>(rows: T[]) =>
    rows.filter((row) => !row.deleted);
  const seenExpenses = new Seen(alive(existing.expenses).map(expenseKey));
  const seenIncomes = new Seen(alive(existing.incomes).map(incomeKey));
  const seenGoals = new Seen(alive(existing.goals).map(goalKey));
  const counts: ImportCounts = {
    expenses: 0,
    incomes: 0,
    goals: 0,
    categories: 0,
    duplicates: 0,
  };
  const created = new Map<string, string>();
  const categoryDrafts: Draft[] = [];
  const drafts: Draft[] = [];

  const categoryIdOf = (name: string): string | null => {
    const choice = choices[name];
    if (!choice) return null;
    if ('use' in choice) return choice.use;
    const key = plainText(choice.create.name);
    const known = created.get(key);
    if (known !== undefined) return known;
    const id = newId();
    created.set(key, id);
    categoryDrafts.push({ type: 'category.put', id, data: choice.create });
    counts.categories += 1;
    return id;
  };

  for (const expense of plan.expenses) {
    if (seenExpenses.take(expenseKey(expense.fields))) {
      counts.duplicates += 1;
      continue;
    }
    const categoryId = categoryIdOf(expense.category);
    if (categoryId === null) continue;
    drafts.push({
      type: 'expense.put',
      id: newId(),
      data: { ...expense.fields, categoryId },
    });
    counts.expenses += 1;
  }
  for (const income of plan.incomes) {
    if (seenIncomes.take(incomeKey(income))) {
      counts.duplicates += 1;
      continue;
    }
    drafts.push({ type: 'income.put', id: newId(), data: income });
    counts.incomes += 1;
  }
  for (const goal of options.withGoals ? plan.goals : []) {
    if (seenGoals.take(goalKey(goal.fields))) {
      counts.duplicates += 1;
      continue;
    }
    const goalId = newId();
    drafts.push({ type: 'goal.put', id: goalId, data: goal.fields });
    goal.done.forEach((done) =>
      drafts.push({
        type: 'contribution.put',
        id: newId(),
        data: { goalId, ...done },
      }),
    );
    counts.goals += 1;
  }
  return { drafts: [...categoryDrafts, ...drafts], counts };
}

export function importCounts(
  plan: ImportPlan,
  choices: Record<string, CategoryChoice>,
  existing: ExistingEntries,
  options: ImportOptions,
): ImportCounts {
  return importDrafts(plan, choices, existing, options, () => '').counts;
}

export function importTotal(counts: ImportCounts): number {
  return counts.expenses + counts.incomes + counts.goals;
}

export function importSummary(counts: ImportCounts): string {
  return [
    counts.expenses > 0 ? counted(counts.expenses, 'gasto', 'gastos') : null,
    counts.incomes > 0 ? counted(counts.incomes, 'entrada', 'entradas') : null,
    counts.goals > 0 ? counted(counts.goals, 'meta', 'metas') : null,
  ]
    .filter((part) => part !== null)
    .join(', ');
}
