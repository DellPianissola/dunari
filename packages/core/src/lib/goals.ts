import type {
  ContributionView,
  Draft,
  GoalFields,
  GoalView,
  IncomeView,
} from '@dunari/contracts/ledger';
import type { SpaceData } from '../sync/spaceStore';
import { type Built, fieldsOf } from './entryForms';
import { monthIncomes, monthSummary } from './ledger';
import { GOAL_LIMITS, LEDGER_LIMITS } from './limits';
import { formatAmount, formatCents, parseCents } from './money';
import { addMonths, monthsOfYear, type YearMonth } from './month';
import { counted } from './text';

export const GOAL_TEXTS = {
  screen: 'Metas',
  newGoal: 'Nova meta',
  editGoal: 'Editar meta',
  name: 'Nome',
  namePlaceholder: 'Ex.: Reserva de emergência',
  fixed: 'Valor fixo por mês',
  percent: 'Parte das entradas',
  percentSuffix: '%',
  percentPlaceholder: '0',
  rule: 'Quanto por mês',
  ruleHint: 'Use um valor fixo, uma parte das entradas ou os dois somados.',
  thisMonth: 'Neste mês',
  previewEmpty: 'O valor do mês aparece aqui.',
  planned: 'Planejado no mês',
  done: 'Guardado',
  remaining: 'Falta',
  afterGoals: 'Sobra depois das metas',
  beforeGoals: 'Antes das metas',
  noGoals: 'Nenhuma meta neste mês',
  noGoalsLead:
    'Diga quanto quer investir ou guardar por mês. Pode ser um valor fixo, uma parte do que entra ou os dois.',
  save: 'Salvar meta',
  remove: 'Encerrar meta',
  removeHint:
    'A meta para de valer a partir deste mês. Os meses anteriores ficam como estão.',
  confirmRemove: 'Encerrar',
  markDone: 'Marcar como cumprida',
  doneLabel: 'Quanto você já separou',
  met: 'Meta cumprida',
  overYear: 'No ano',
  ofMonth: 'Metas de',
  ofPlanned: 'do planejado',
  add: 'Adicionar meta',
  plannedShort: 'Planejado',
  doneShort: 'Guardado',
} as const;

const BPS_PER_PERCENT = 100;
const BPS_SCALE = 100 * BPS_PER_PERCENT;
const PERCENT = /^\d{1,3}([.,]\d{1,2})?$/;

export interface GoalFormValues {
  name: string;
  fixed: string;
  percent: string;
}

export interface GoalRow {
  goal: GoalView;
  targetCents: number;
  doneCents: number;
  remainingCents: number;
  percent: number;
  met: boolean;
  contributions: ContributionView[];
}

export interface GoalTotals {
  plannedCents: number;
  doneCents: number;
  remainingCents: number;
  percent: number;
}

export interface GoalsYearRow extends GoalTotals {
  month: YearMonth;
}

export function goalActiveIn(goal: GoalView, month: YearMonth): boolean {
  return (
    !goal.deleted &&
    month >= goal.startMonth &&
    (goal.endMonth === null || month <= goal.endMonth)
  );
}

export function goalTargetCents(
  goal: Pick<GoalFields, 'fixedCents' | 'percentBps'>,
  incomeCents: number,
): number {
  const share = Math.floor(
    (incomeCents * goal.percentBps + BPS_SCALE / 2) / BPS_SCALE,
  );
  return goal.fixedCents + share;
}

export const coverage = (doneCents: number, targetCents: number): number =>
  targetCents <= 0
    ? 0
    : Math.min(100, Math.floor((doneCents * 100) / targetCents));

function incomeCentsIn(incomes: IncomeView[], month: YearMonth): number {
  return monthIncomes(incomes, month).reduce(
    (total, income) => total + income.amountCents,
    0,
  );
}

export function monthGoals(
  goals: GoalView[],
  contributions: ContributionView[],
  incomes: IncomeView[],
  month: YearMonth,
): GoalRow[] {
  const incomeCents = incomeCentsIn(incomes, month);
  return goals
    .filter((goal) => goalActiveIn(goal, month))
    .map((goal) => {
      const mine = contributions.filter(
        (contribution) =>
          !contribution.deleted &&
          contribution.goalId === goal.id &&
          contribution.month === month,
      );
      const targetCents = goalTargetCents(goal, incomeCents);
      const doneCents = mine.reduce(
        (total, contribution) => total + contribution.amountCents,
        0,
      );
      return {
        goal,
        targetCents,
        doneCents,
        remainingCents: Math.max(0, targetCents - doneCents),
        percent: coverage(doneCents, targetCents),
        met: targetCents > 0 && doneCents >= targetCents,
        contributions: mine,
      };
    })
    .sort((a, b) => a.goal.name.localeCompare(b.goal.name, 'pt-BR'));
}

export function goalTotals(rows: GoalRow[]): GoalTotals {
  const plannedCents = rows.reduce((sum, row) => sum + row.targetCents, 0);
  const remainingCents = rows.reduce((sum, row) => sum + row.remainingCents, 0);
  return {
    plannedCents,
    doneCents: rows.reduce((sum, row) => sum + row.doneCents, 0),
    remainingCents,
    percent: coverage(plannedCents - remainingCents, plannedCents),
  };
}

export function leftAfterGoals(balanceCents: number, rows: GoalRow[]): number {
  return balanceCents - goalTotals(rows).plannedCents;
}

export interface MonthGoals {
  rows: GoalRow[];
  totals: GoalTotals;
  incomeCents: number;
  leftCents: number;
}

export function goalsOfMonth(
  ledger: Pick<SpaceData, 'goals' | 'contributions' | 'incomes' | 'expenses'>,
  month: YearMonth,
): MonthGoals {
  const rows = monthGoals(
    ledger.goals,
    ledger.contributions,
    ledger.incomes,
    month,
  );
  const { incomeCents, balanceCents } = monthSummary(
    ledger.expenses,
    ledger.incomes,
    month,
  );
  return {
    rows,
    totals: goalTotals(rows),
    incomeCents,
    leftCents: leftAfterGoals(balanceCents, rows),
  };
}

export function goalsCaption(rows: GoalRow[]): string {
  if (rows.length === 0) return GOAL_TEXTS.noGoals;
  return `${formatCents(goalTotals(rows).plannedCents)} em ${counted(rows.length, 'meta', 'metas')}`;
}

export function yearGoals(
  goals: GoalView[],
  contributions: ContributionView[],
  incomes: IncomeView[],
  year: number,
): GoalsYearRow[] {
  return monthsOfYear(year).map((month) => ({
    month,
    ...goalTotals(monthGoals(goals, contributions, incomes, month)),
  }));
}

function percentText(percentBps: number): string {
  const whole = Math.floor(percentBps / BPS_PER_PERCENT);
  const fraction = percentBps % BPS_PER_PERCENT;
  if (fraction === 0) return String(whole);
  return `${whole},${String(fraction).padStart(2, '0').replace(/0$/, '')}`;
}

export function percentLabel(percentBps: number): string {
  return `${percentText(percentBps)}${GOAL_TEXTS.percentSuffix}`;
}

export function goalRule(
  goal: Pick<GoalFields, 'fixedCents' | 'percentBps'>,
): string {
  const parts = [
    goal.fixedCents > 0 ? formatCents(goal.fixedCents) : null,
    goal.percentBps > 0
      ? `${percentLabel(goal.percentBps)} das entradas`
      : null,
  ].filter((part) => part !== null);
  return parts.join(' + ');
}

export function emptyGoalForm(): GoalFormValues {
  return { name: '', fixed: '', percent: '' };
}

export function goalFormOf(goal: GoalView): GoalFormValues {
  return {
    name: goal.name,
    fixed: goal.fixedCents > 0 ? formatAmount(goal.fixedCents) : '',
    percent: goal.percentBps > 0 ? percentText(goal.percentBps) : '',
  };
}

function parsePercentBps(text: string): number | null {
  const clean = text.replace(/%|\s/g, '');
  if (!PERCENT.test(clean)) return null;
  const [whole, fraction = ''] = clean.replace(',', '.').split('.');
  const bps = Number(whole) * BPS_PER_PERCENT + Number(fraction.padEnd(2, '0'));
  return bps > 0 && bps <= GOAL_LIMITS.maxPercentBps ? bps : null;
}

export function buildGoal(
  values: GoalFormValues,
  month: YearMonth,
  original: GoalView | null = null,
): Built<GoalFields> {
  const name = values.name.trim();
  if (!name) return { missing: 'Informe o nome' };
  if (name.length > LEDGER_LIMITS.nameMaxLength) {
    return {
      missing: `Nome com até ${LEDGER_LIMITS.nameMaxLength} caracteres`,
    };
  }
  const asksFixed = values.fixed.trim() !== '';
  const asksPercent = values.percent.trim() !== '';
  if (!asksFixed && !asksPercent) return { missing: 'Informe quanto por mês' };
  const fixedCents = asksFixed ? parseCents(values.fixed) : 0;
  if (fixedCents === null) return { missing: 'Valor fixo inválido' };
  const percentBps = asksPercent ? parsePercentBps(values.percent) : 0;
  if (percentBps === null)
    return { missing: 'Parte das entradas entre 0,01 e 100' };
  return {
    fields: {
      name,
      fixedCents,
      percentBps,
      startMonth: original?.startMonth ?? month,
      endMonth: original?.endMonth ?? null,
    },
  };
}

const fromMonthOn = (
  contributions: ContributionView[],
  goalId: string,
  month: YearMonth,
): ContributionView[] =>
  contributions.filter(
    (item) => !item.deleted && item.goalId === goalId && item.month >= month,
  );

const removed = (items: ContributionView[]): Draft[] =>
  items.map(({ id }) => ({ type: 'contribution.delete', id }));

export function goalSaveDrafts(
  original: GoalView | null,
  fields: GoalFields,
  month: YearMonth,
  contributions: ContributionView[],
  newId: () => string,
): Draft[] {
  if (!original) return [{ type: 'goal.put', id: newId(), data: fields }];
  const startsNewTarget =
    (fields.fixedCents !== original.fixedCents ||
      fields.percentBps !== original.percentBps) &&
    month > original.startMonth &&
    (original.endMonth === null || month <= original.endMonth);
  if (!startsNewTarget) {
    return [{ type: 'goal.put', id: original.id, data: fields }];
  }
  const id = newId();
  return [
    {
      type: 'goal.put',
      id: original.id,
      data: {
        ...fieldsOf(original),
        name: fields.name,
        endMonth: addMonths(month, -1),
      },
    },
    { type: 'goal.put', id, data: { ...fields, startMonth: month } },
    ...fromMonthOn(contributions, original.id, month).map((item): Draft => ({
      type: 'contribution.put',
      id: item.id,
      data: { goalId: id, month: item.month, amountCents: item.amountCents },
    })),
  ];
}

export function goalEndDrafts(
  goal: GoalView,
  contributions: ContributionView[],
  month: YearMonth,
): Draft[] {
  if (month <= goal.startMonth) {
    return [
      ...removed(fromMonthOn(contributions, goal.id, goal.startMonth)),
      { type: 'goal.delete', id: goal.id },
    ];
  }
  return [
    ...removed(fromMonthOn(contributions, goal.id, month)),
    {
      type: 'goal.put',
      id: goal.id,
      data: { ...fieldsOf(goal), endMonth: addMonths(month, -1) },
    },
  ];
}

export function goalDoneDrafts(
  goalId: string,
  contributions: ContributionView[],
  month: YearMonth,
  amountCents: number,
  newId: () => string,
): Draft[] {
  const mine = contributions.filter(
    (item) => !item.deleted && item.goalId === goalId && item.month === month,
  );
  if (amountCents <= 0) return removed(mine);
  const [kept, ...extra] = mine;
  return [
    ...removed(extra),
    {
      type: 'contribution.put',
      id: kept?.id ?? newId(),
      data: { goalId, month, amountCents },
    },
  ];
}

function parseDoneCents(text: string): number | null {
  const clean = text.trim();
  if (clean === '' || /^0+([.,]0{1,2})?$/.test(clean)) return 0;
  return parseCents(clean);
}

export type DoneChange = { cents: number } | { invalid: true } | null;

export function doneChange(text: string, doneCents: number): DoneChange {
  const cents = parseDoneCents(text);
  if (cents === null) return { invalid: true };
  return cents === doneCents ? null : { cents };
}
