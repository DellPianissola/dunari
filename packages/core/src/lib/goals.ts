import type {
  ContributionView,
  GoalFields,
  GoalView,
  IncomeView,
} from '@dunari/contracts/ledger';
import type { SpaceData } from '../sync/spaceStore';
import type { Built } from './entryForms';
import { monthIncomes, monthSummary } from './ledger';
import { GOAL_LIMITS, LEDGER_LIMITS } from './limits';
import { formatAmount, formatCents, type Money, parseCents } from './money';
import {
  addMonths,
  monthLabel,
  monthName,
  monthsOfYear,
  YEAR_RANGE,
  type YearMonth,
  yearOf,
} from './month';
import type { ShareRoom } from './spans';
import { compareText, counted } from './text';

export const GOAL_TEXTS = {
  screen: 'Metas',
  newGoal: 'Nova meta',
  editGoal: 'Editar meta',
  name: 'Nome',
  namePlaceholder: 'Ex.: Reserva de emergência',
  fixed: 'Valor fixo',
  percent: '% das entradas',
  percentSuffix: '%',
  percentPlaceholder: '0',
  rule: 'Quanto por mês',
  ruleHint: 'Use um valor fixo, uma parte das entradas ou os dois somados.',
  repeat: 'Vale para',
  until: 'Último mês',
  everyMonth: 'Todo mês',
  planned: 'Planejado no mês',
  done: 'Guardado',
  afterGoals: 'Sobra depois das metas',
  beforeGoals: 'Antes das metas',
  noGoals: 'Nenhuma meta neste mês',
  lead: 'O que guardar no mês. Para juntar um valor total, sem prazo, use um objetivo.',
  save: 'Salvar meta',
  remove: 'Encerrar meta',
  removeHint:
    'A meta para de valer a partir deste mês. Os meses anteriores ficam como estão.',
  confirmRemove: 'Encerrar',
  removePast: 'Tirar deste mês',
  confirmRemovePast: 'Tirar',
  markDone: 'Marcar como cumprida',
  doneLabel: 'Quanto você já separou',
  met: 'Meta cumprida',
  overYear: 'No ano',
  ofMonth: 'Metas do mês',
  ofPlanned: 'do planejado',
  add: 'Adicionar meta',
  plannedShort: 'Planejado',
  doneShort: 'Guardado',
} as const;

const BPS_PER_PERCENT = 100;
const BPS_SCALE = 100 * BPS_PER_PERCENT;
const PERCENT = /^\d{1,3}([.,]\d{1,2})?$/;

export type GoalRepeat = 'ONCE' | 'UNTIL' | 'ALWAYS';

const UNTIL_MONTHS = 24;

export interface GoalFormValues {
  name: string;
  fixed: string;
  percent: string;
  repeat: GoalRepeat;
  until: YearMonth;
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

export function incomeCentsIn(incomes: IncomeView[], month: YearMonth): number {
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
    .sort((a, b) => compareText(a.goal.name, b.goal.name));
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

export function reservedCents(rows: GoalRow[]): number {
  return rows.reduce(
    (sum, row) => sum + Math.max(row.targetCents, row.doneCents),
    0,
  );
}

export function leftAfterGoals(balanceCents: number, rows: GoalRow[]): number {
  return balanceCents - reservedCents(rows);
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

export function goalsCaption(
  rows: GoalRow[],
  money: Money = formatCents,
): string {
  if (rows.length === 0) return GOAL_TEXTS.noGoals;
  return `${money(reservedCents(rows))} reservados para ${counted(rows.length, 'meta', 'metas')}`;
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

export function percentText(percentBps: number): string {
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
  money: Money = formatCents,
): string {
  const parts = [
    goal.fixedCents > 0 ? money(goal.fixedCents) : null,
    goal.percentBps > 0
      ? `${percentLabel(goal.percentBps)} das entradas`
      : null,
  ].filter((part) => part !== null);
  return parts.join(' + ');
}

function goalPeriod({ startMonth, endMonth }: GoalView): string {
  if (endMonth === null) return GOAL_TEXTS.everyMonth;
  const last = monthName(endMonth).toLowerCase();
  return startMonth === endMonth
    ? `Só em ${last}`
    : `Até ${last} de ${yearOf(endMonth)}`;
}

export function goalCaption(
  goal: GoalView,
  money: Money = formatCents,
): string {
  const period = goalPeriod(goal);
  return goal.percentBps > 0 ? `${goalRule(goal, money)} · ${period}` : period;
}

export function emptyGoalForm(month: YearMonth): GoalFormValues {
  return {
    name: '',
    fixed: '',
    percent: '',
    repeat: 'ONCE',
    until: addMonths(month, 1),
  };
}

export function repeatOf(
  goal: Pick<GoalFields, 'endMonth'>,
  month: YearMonth,
): GoalRepeat {
  if (goal.endMonth === null) return 'ALWAYS';
  return goal.endMonth === month ? 'ONCE' : 'UNTIL';
}

export function goalFormOf(goal: GoalView, month: YearMonth): GoalFormValues {
  const repeat = repeatOf(goal, month);
  return {
    name: goal.name,
    fixed: goal.fixedCents > 0 ? formatAmount(goal.fixedCents) : '',
    percent: goal.percentBps > 0 ? percentText(goal.percentBps) : '',
    repeat,
    until:
      repeat === 'UNTIL' && goal.endMonth ? goal.endMonth : addMonths(month, 1),
  };
}

export function repeatOptions(
  month: YearMonth,
  original: Pick<GoalFields, 'startMonth'> | null,
): { value: GoalRepeat; label: string }[] {
  const running = original !== null && original.startMonth < month;
  return [
    { value: 'ONCE', label: running ? 'Até este mês' : 'Só este mês' },
    { value: 'UNTIL', label: 'Até outro mês' },
    { value: 'ALWAYS', label: GOAL_TEXTS.everyMonth },
  ];
}

export function untilOptions(
  month: YearMonth,
  chosen: YearMonth,
): { value: YearMonth; label: string }[] {
  const months = Array.from({ length: UNTIL_MONTHS }, (_, at) =>
    addMonths(month, at + 1),
  ).filter((option) => yearOf(option) <= YEAR_RANGE.max);
  return (months.includes(chosen) ? months : [...months, chosen]).map(
    (value) => ({ value, label: monthLabel(value) }),
  );
}

export const isPastEdit = (
  editing: boolean,
  month: YearMonth,
  today: YearMonth,
): boolean => editing && month < today;

export const pastEditHint = (month: YearMonth): string =>
  `O valor muda só em ${monthLabel(month).toLowerCase()}. Os outros meses ficam como estão.`;

export function goalLabels(past: boolean, month: YearMonth) {
  if (!past) return GOAL_TEXTS;
  return {
    save: GOAL_TEXTS.save,
    remove: GOAL_TEXTS.removePast,
    confirmRemove: GOAL_TEXTS.confirmRemovePast,
    removeHint: `A meta sai só de ${monthLabel(month).toLowerCase()}, com o que foi guardado nele. Os outros meses ficam como estão.`,
  };
}

function parsePercentBps(text: string): number | null {
  const clean = text.replace(/%|\s/g, '');
  if (!PERCENT.test(clean)) return null;
  const [whole, fraction = ''] = clean.replace(',', '.').split('.');
  const bps = Number(whole) * BPS_PER_PERCENT + Number(fraction.padEnd(2, '0'));
  return bps > 0 && bps <= GOAL_LIMITS.maxPercentBps ? bps : null;
}

export function endOf(
  { repeat, until }: Pick<GoalFormValues, 'repeat' | 'until'>,
  month: YearMonth,
): YearMonth | null {
  if (repeat === 'ALWAYS') return null;
  return repeat === 'ONCE' ? month : until;
}

export type GoalRule = Pick<GoalFields, 'fixedCents' | 'percentBps'>;

export function buildRule(
  values: Pick<GoalFormValues, 'fixed' | 'percent'>,
  none: string,
  roomBps: number = GOAL_LIMITS.maxPercentBps,
): Built<GoalRule> {
  const asksFixed = values.fixed.trim() !== '';
  const asksPercent = values.percent.trim() !== '';
  if (!asksFixed && !asksPercent) return { missing: none };
  const fixedCents = asksFixed ? parseCents(values.fixed) : 0;
  if (fixedCents === null) return { missing: 'Valor fixo inválido' };
  const percentBps = asksPercent ? parsePercentBps(values.percent) : 0;
  if (percentBps === null)
    return { missing: 'Parte das entradas entre 0,01 e 100' };
  if (percentBps > roomBps)
    return { missing: `Só restam ${percentLabel(roomBps)} das entradas` };
  return { fields: { fixedCents, percentBps } };
}

export function buildGoal(
  values: GoalFormValues,
  month: YearMonth,
  original: GoalView | null = null,
  room?: ShareRoom,
): Built<GoalFields> {
  const name = values.name.trim();
  if (!name) return { missing: 'Informe o nome' };
  if (name.length > LEDGER_LIMITS.nameMaxLength) {
    return {
      missing: `Nome com até ${LEDGER_LIMITS.nameMaxLength} caracteres`,
    };
  }
  const endMonth = endOf(values, month);
  const rule = buildRule(values, 'Informe quanto por mês', room?.(endMonth));
  if ('missing' in rule) return rule;
  return {
    fields: {
      name,
      ...rule.fields,
      startMonth: original?.startMonth ?? month,
      endMonth,
    },
  };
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
