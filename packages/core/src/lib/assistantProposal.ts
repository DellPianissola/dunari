import type {
  BudgetFields,
  CategoryFields,
  DepositFields,
  Draft,
  ExpenseFields,
  GoalFields,
  IncomeFields,
  ObjectiveFields,
} from '@dunari/contracts/ledger';
import {
  ASSISTANT_LIMITS,
  type AssistantContext,
  categoryNameOf,
  isIntBetween,
  isYearMonth,
} from './assistantTools';
import { budgetSetDrafts } from './budgetDrafts';
import {
  activeCategories,
  CATEGORY_NAME_MAX_LENGTH,
  colorPicker,
  DEFAULT_CATEGORY_ICON,
} from './categories';
import { expenseWrites, fieldsOf } from './entryForms';
import { goalSaveDrafts } from './goalDrafts';
import { percentLabel } from './goals';
import { GOAL_LIMITS, LEDGER_LIMITS } from './limits';
import { formatCents } from './money';
import { monthLabel, monthOf } from './month';
import { plainText } from './text';

export type ProposalState =
  'pending' | 'applied' | 'declined' | 'undone' | 'stale';

export const PROPOSAL_TEXTS = {
  create: 'Criar',
  update: 'Editar',
  delete: 'Excluir',
  expense: 'Gasto',
  income: 'Entrada',
  goal: 'Meta',
  budget: 'Limite',
  objective: 'Objetivo',
  deposit: 'Aporte',
  category: 'Categoria',
  confirm: 'Confirmar',
  decline: 'Recusar',
  undo: 'Desfazer',
  applied: 'Aplicado',
  declined: 'Recusado',
  undone: 'Desfeito',
  stale: 'Os dados mudaram. Peça de novo.',
  monthly: 'todo mês',
  since: (month: string) => `desde ${month}`,
  ofIncomes: (percent: string) => `${percent} das entradas`,
  everyMonth: 'todos os meses',
  everyInstallment: 'todas as parcelas',
  deleteWarning:
    'Só dá para desfazer a exclusão nesta conversa. Ao começar outra ou recarregar a página, não dá mais.',
  resetTitle: 'Começar outra conversa?',
  resetWarning:
    'O que o Khazin aplicou nesta conversa não poderá mais ser desfeito por aqui.',
} as const;

export const PROPOSAL_SETTLED: Record<
  Exclude<ProposalState, 'pending'>,
  string
> = {
  applied: PROPOSAL_TEXTS.applied,
  declined: PROPOSAL_TEXTS.declined,
  undone: PROPOSAL_TEXTS.undone,
  stale: PROPOSAL_TEXTS.stale,
};

export type ProposalType =
  | 'expense'
  | 'income'
  | 'goal'
  | 'budget'
  | 'objective'
  | 'deposit'
  | 'category';

export type ProposalAction = 'create' | 'update' | 'delete';

export interface ProposalLine {
  action: ProposalAction;
  type: ProposalType;
  title: string;
  detail: string;
}

export interface Proposal {
  summary: string;
  lines: ProposalLine[];
  drafts: Draft[];
}

export type ProposalResult = { proposal: Proposal } | { problems: string[] };

export interface ProposalContext extends AssistantContext {
  newId: () => string;
}

class Refused extends Error {}

type Fields = Record<string, unknown>;

interface Built {
  title: string;
  detail: string[];
  drafts: Draft[];
}

const live = <Row extends { id: string; deleted: boolean }>(
  rows: Row[],
  id: unknown,
  what: string,
): Row => {
  const row = rows.find((item) => item.id === id && !item.deleted);
  if (!row) throw new Refused(`${what} com id "${String(id)}" não existe.`);
  return row;
};

function nameOf(fields: Fields, max: number = LEDGER_LIMITS.nameMaxLength) {
  const name = typeof fields.name === 'string' ? fields.name.trim() : '';
  if (!name || name.length > max) {
    throw new Refused(`\`name\` precisa ter de 1 a ${max} caracteres.`);
  }
  return name;
}

function centsOf(fields: Fields, key: string, min = 1): number {
  const cents = fields[key];
  if (!isIntBetween(cents, min, LEDGER_LIMITS.maxCents)) {
    throw new Refused(`\`${key}\` precisa ser um inteiro em centavos.`);
  }
  return cents;
}

function monthIn(fields: Fields, key: string): string {
  const month = fields[key];
  if (!isYearMonth(month)) throw new Refused(`\`${key}\` precisa ser AAAA-MM.`);
  return month;
}

function endMonthIn(fields: Fields): string | null {
  if (fields.endMonth === null || fields.endMonth === undefined) return null;
  const endMonth = monthIn(fields, 'endMonth');
  if (isYearMonth(fields.startMonth) && endMonth < fields.startMonth) {
    throw new Refused('`endMonth` não pode vir antes de `startMonth`.');
  }
  return endMonth;
}

function dayIn(fields: Fields): number | null {
  const { day } = fields;
  if (day === null || day === undefined) return null;
  const { min, max } = LEDGER_LIMITS.day;
  if (!isIntBetween(day, min, max)) {
    throw new Refused(`\`day\` precisa ficar entre ${min} e ${max}.`);
  }
  return day;
}

const ACTIONS: ProposalAction[] = ['create', 'update', 'delete'];

export const proposalSummary = (lines: ProposalLine[]): string =>
  ACTIONS.map((action) => ({
    action,
    count: lines.filter((line) => line.action === action).length,
  }))
    .filter(({ count }) => count > 0)
    .map(({ action, count }) => `${PROPOSAL_TEXTS[action]} ${count}`)
    .join(' · ');

function ruleOf(fields: Fields): Pick<GoalFields, 'fixedCents' | 'percentBps'> {
  const fixedCents = centsOf(fields, 'fixedCents', 0);
  const percentBps = fields.percentBps;
  if (!isIntBetween(percentBps, 0, GOAL_LIMITS.maxPercentBps)) {
    throw new Refused('`percentBps` precisa ficar entre 0 e 10000.');
  }
  if (fixedCents === 0 && percentBps === 0) {
    throw new Refused('Informe `fixedCents` ou `percentBps` maior que zero.');
  }
  return { fixedCents, percentBps };
}

const ruleText = (rule: Pick<GoalFields, 'fixedCents' | 'percentBps'>) =>
  [
    rule.fixedCents > 0 ? formatCents(rule.fixedCents) : null,
    rule.percentBps > 0
      ? PROPOSAL_TEXTS.ofIncomes(percentLabel(rule.percentBps))
      : null,
  ]
    .filter(Boolean)
    .join(' + ');

function categoryIn(fields: Fields, { data }: ProposalContext): string {
  return live(activeCategories(data.categories), fields.categoryId, 'Categoria')
    .id;
}

function expense(change: Change, ctx: ProposalContext): Built {
  const { data, today, newId } = ctx;
  const original = change.id ? live(data.expenses, change.id, 'Gasto') : null;
  const merged: Fields = {
    spentById: null,
    day: null,
    kind: 'ONE_OFF',
    installments: null,
    firstInstallment: null,
    endMonth: null,
    paidWithId: null,
    afterClosing: false,
    ...(original && fieldsOf(original)),
    ...change.fields,
  };
  const kind = merged.kind as ExpenseFields['kind'];
  if (!['ONE_OFF', 'INSTALLMENT', 'RECURRING'].includes(kind)) {
    throw new Refused('`kind` precisa ser ONE_OFF, INSTALLMENT ou RECURRING.');
  }
  const { min, max } = LEDGER_LIMITS.installments;
  const installments = merged.installments;
  if (kind === 'INSTALLMENT' && !isIntBetween(installments, min, max)) {
    throw new Refused(`\`installments\` precisa ficar entre ${min} e ${max}.`);
  }
  if (merged.paidWithId !== null) {
    live(data.paymentMethods, merged.paidWithId, 'Forma de pagamento');
  }
  const fields: ExpenseFields = {
    name: nameOf(merged),
    categoryId:
      original && original.categoryId === merged.categoryId
        ? original.categoryId
        : categoryIn(merged, ctx),
    spentById: original?.spentById ?? null,
    startMonth: monthIn(merged, 'startMonth'),
    day: dayIn(merged),
    kind,
    totalCents: centsOf(merged, 'totalCents'),
    installments: kind === 'INSTALLMENT' ? (installments as number) : null,
    firstInstallment:
      kind === 'INSTALLMENT' ? (original?.firstInstallment ?? 1) : null,
    endMonth: kind === 'RECURRING' ? endMonthIn(merged) : null,
    paidWithId: merged.paidWithId as string | null,
    afterClosing: original?.afterClosing ?? false,
  };
  return {
    title: fields.name,
    detail: [
      formatCents(fields.totalCents),
      fields.installments ? `${fields.installments}x` : null,
      kind === 'RECURRING' ? PROPOSAL_TEXTS.monthly : null,
      categoryNameOf(data.categories, fields.categoryId),
      monthLabel(fields.startMonth),
    ].filter((part): part is string => part !== null),
    drafts: expenseWrites(original, fields, monthOf(today), newId).map(
      (write) => ({ type: 'expense.put', id: write.id, data: write.fields }),
    ),
  };
}

function income(change: Change, { data, newId }: ProposalContext): Built {
  const original = change.id ? live(data.incomes, change.id, 'Entrada') : null;
  const merged: Fields = {
    ...(original && fieldsOf(original)),
    ...change.fields,
  };
  const fields: IncomeFields = {
    name: nameOf(merged),
    month: monthIn(merged, 'month'),
    amountCents: centsOf(merged, 'amountCents'),
    memberId: original?.memberId ?? null,
  };
  return {
    title: fields.name,
    detail: [formatCents(fields.amountCents), monthLabel(fields.month)],
    drafts: [{ type: 'income.put', id: original?.id ?? newId(), data: fields }],
  };
}

function goal(change: Change, ctx: ProposalContext): Built {
  const { data, today, newId } = ctx;
  const original = change.id ? live(data.goals, change.id, 'Meta') : null;
  const merged: Fields = {
    ...(original && fieldsOf(original)),
    ...change.fields,
  };
  const fields: GoalFields = {
    name: nameOf(merged),
    ...ruleOf(merged),
    startMonth: monthIn(merged, 'startMonth'),
    endMonth: endMonthIn(merged),
  };
  return {
    title: fields.name,
    detail: [
      ruleText(fields),
      PROPOSAL_TEXTS.since(monthLabel(fields.startMonth)),
    ],
    drafts: goalSaveDrafts(original, fields, {
      month: original ? monthOf(today) : fields.startMonth,
      today: monthOf(today),
      contributions: data.contributions,
      newId,
    }),
  };
}

function budget(change: Change, ctx: ProposalContext): Built {
  const { data, today, newId } = ctx;
  const original = change.id ? live(data.budgets, change.id, 'Limite') : null;
  const merged: Fields = {
    startMonth: monthOf(today),
    ...(original && { ...fieldsOf(original), startMonth: monthOf(today) }),
    ...change.fields,
  };
  const fields: BudgetFields = {
    categoryId: categoryIn(merged, ctx),
    ...ruleOf(merged),
    startMonth: monthIn(merged, 'startMonth'),
    endMonth: endMonthIn(merged),
  };
  const { categoryId, startMonth, ...limit } = fields;
  return {
    title: categoryNameOf(data.categories, categoryId),
    detail: [ruleText(fields), PROPOSAL_TEXTS.since(monthLabel(startMonth))],
    drafts: budgetSetDrafts(data.budgets, limit, {
      categoryId,
      month: startMonth,
      today: monthOf(today),
      newId,
    }),
  };
}

function objective(change: Change, { data, newId }: ProposalContext): Built {
  const original = change.id
    ? live(data.objectives, change.id, 'Objetivo')
    : null;
  const merged: Fields = {
    ...(original && fieldsOf(original)),
    ...change.fields,
  };
  const fields: ObjectiveFields = {
    name: nameOf(merged),
    targetCents: centsOf(merged, 'targetCents'),
    featured: original?.featured ?? false,
  };
  return {
    title: fields.name,
    detail: [formatCents(fields.targetCents)],
    drafts: [
      { type: 'objective.put', id: original?.id ?? newId(), data: fields },
    ],
  };
}

function deposit(change: Change, { data, newId }: ProposalContext): Built {
  const original = change.id ? live(data.deposits, change.id, 'Aporte') : null;
  const merged: Fields = {
    ...(original && fieldsOf(original)),
    ...change.fields,
  };
  const target = live(data.objectives, merged.objectiveId, 'Objetivo');
  const fields: DepositFields = {
    objectiveId: target.id,
    month: monthIn(merged, 'month'),
    amountCents: centsOf(merged, 'amountCents'),
  };
  return {
    title: target.name,
    detail: [formatCents(fields.amountCents), monthLabel(fields.month)],
    drafts: [
      { type: 'deposit.put', id: original?.id ?? newId(), data: fields },
    ],
  };
}

function category(change: Change, { data, newId }: ProposalContext): Built {
  if (change.id) throw new Refused('Categoria só pode ser criada.');
  const name = nameOf(change.fields, CATEGORY_NAME_MAX_LENGTH);
  const taken = activeCategories(data.categories).some(
    (item) => plainText(item.name) === plainText(name),
  );
  if (taken) throw new Refused(`Já existe a categoria "${name}".`);
  const fields: CategoryFields = {
    name,
    color: colorPicker(data.categories)(),
    icon: DEFAULT_CATEGORY_ICON,
    archived: false,
  };
  return {
    title: name,
    detail: [],
    drafts: [{ type: 'category.put', id: newId(), data: fields }],
  };
}

const withoutId = (rows: { id: string }[], type: Draft['type']): Draft[] =>
  rows.map(({ id }) => ({ type, id }) as Draft);

function removal(change: Change, { data }: ProposalContext): Built {
  const { id } = change;
  switch (change.type) {
    case 'expense': {
      const row = live(data.expenses, id, 'Gasto');
      return {
        title: row.name,
        detail: [
          formatCents(row.totalCents),
          categoryNameOf(data.categories, row.categoryId),
          monthLabel(row.startMonth),
          ...(row.kind === 'RECURRING' ? [PROPOSAL_TEXTS.everyMonth] : []),
          ...(row.kind === 'INSTALLMENT'
            ? [PROPOSAL_TEXTS.everyInstallment]
            : []),
        ],
        drafts: [{ type: 'expense.delete', id: row.id }],
      };
    }
    case 'income': {
      const row = live(data.incomes, id, 'Entrada');
      return {
        title: row.name,
        detail: [formatCents(row.amountCents), monthLabel(row.month)],
        drafts: [{ type: 'income.delete', id: row.id }],
      };
    }
    case 'goal': {
      const row = live(data.goals, id, 'Meta');
      return {
        title: row.name,
        detail: [ruleText(row)],
        drafts: [
          ...withoutId(
            data.contributions.filter(
              (item) => item.goalId === row.id && !item.deleted,
            ),
            'contribution.delete',
          ),
          { type: 'goal.delete', id: row.id },
        ],
      };
    }
    case 'budget': {
      const row = live(data.budgets, id, 'Limite');
      return {
        title: categoryNameOf(data.categories, row.categoryId),
        detail: [ruleText(row)],
        drafts: [{ type: 'budget.delete', id: row.id }],
      };
    }
    case 'objective': {
      const row = live(data.objectives, id, 'Objetivo');
      return {
        title: row.name,
        detail: [formatCents(row.targetCents)],
        drafts: [
          ...withoutId(
            data.deposits.filter(
              (item) => item.objectiveId === row.id && !item.deleted,
            ),
            'deposit.delete',
          ),
          { type: 'objective.delete', id: row.id },
        ],
      };
    }
    case 'deposit': {
      const row = live(data.deposits, id, 'Aporte');
      return {
        title: live(data.objectives, row.objectiveId, 'Objetivo').name,
        detail: [formatCents(row.amountCents), monthLabel(row.month)],
        drafts: [{ type: 'deposit.delete', id: row.id }],
      };
    }
    case 'category':
      throw new Refused('Categoria não pode ser excluída por aqui.');
  }
}

const BUILDERS: Record<
  ProposalType,
  (change: Change, ctx: ProposalContext) => Built
> = { expense, income, goal, budget, objective, deposit, category };

interface Change {
  action: ProposalAction;
  type: ProposalType;
  id: string | null;
  fields: Fields;
}

function changeOf(raw: unknown): Change {
  const { action, type, id, fields } = (raw ?? {}) as Fields;
  if (action !== 'create' && action !== 'update' && action !== 'delete') {
    throw new Refused('`action` precisa ser create, update ou delete.');
  }
  if (typeof type !== 'string' || !(type in BUILDERS)) {
    throw new Refused(`Tipo desconhecido: ${String(type)}.`);
  }
  if (action !== 'create' && typeof id !== 'string') {
    throw new Refused(`\`${action}\` precisa do \`id\` da linha.`);
  }
  if (action !== 'delete' && (typeof fields !== 'object' || fields === null)) {
    throw new Refused('`fields` precisa ser um objeto.');
  }
  return {
    action,
    type: type as ProposalType,
    id: action === 'create' ? null : (id as string),
    fields: (fields ?? {}) as Fields,
  };
}

export function buildProposal(
  input: unknown,
  ctx: ProposalContext,
): ProposalResult {
  const { changes } = (input ?? {}) as Fields;
  if (!Array.isArray(changes) || changes.length === 0) {
    return { problems: ['`changes` precisa ter ao menos uma mudança.'] };
  }
  const { maxChanges, maxDeletes } = ASSISTANT_LIMITS;
  if (changes.length > maxChanges) {
    return {
      problems: [`No máximo ${maxChanges} mudanças por proposta. Divida.`],
    };
  }
  const deletes = changes.filter(
    (change) => (change as Fields | null)?.action === 'delete',
  );
  if (deletes.length > maxDeletes) {
    return {
      problems: [
        `No máximo ${maxDeletes} exclusões por proposta. Proponha em partes e deixe a pessoa confirmar cada uma.`,
      ],
    };
  }
  const lines: ProposalLine[] = [];
  const drafts: Draft[] = [];
  const problems: string[] = [];
  changes.forEach((raw, index) => {
    try {
      const change = changeOf(raw);
      const built =
        change.action === 'delete'
          ? removal(change, ctx)
          : BUILDERS[change.type](change, ctx);
      lines.push({
        action: change.action,
        type: change.type,
        title: built.title,
        detail: built.detail.join(' · '),
      });
      drafts.push(...built.drafts);
    } catch (error) {
      if (!(error instanceof Refused)) throw error;
      problems.push(`Mudança ${index + 1}: ${error.message}`);
    }
  });
  if (problems.length > 0) return { problems };
  if (drafts.length === 0) {
    return { problems: ['Nada muda: os valores já são esses.'] };
  }
  if (drafts.length > LEDGER_LIMITS.maxOperations) {
    return { problems: ['Mudanças demais para uma proposta só.'] };
  }
  return {
    proposal: {
      summary: proposalSummary(lines),
      lines,
      drafts,
    },
  };
}
