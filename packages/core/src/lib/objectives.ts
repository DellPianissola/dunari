import type {
  DepositFields,
  DepositView,
  ObjectiveFields,
  ObjectiveView,
  OpeningBalanceFields,
  OpeningBalanceView,
} from '@dunari/contracts/ledger';
import { type Built, nameMissing } from './entryForms';
import { coverage } from './goals';
import {
  formatAmount,
  formatCents,
  type Money,
  parseCents,
  parseSignedCents,
} from './money';
import { monthsBetween, type YearMonth } from './month';
import { compareText } from './text';

export const OBJECTIVE_TEXTS = {
  section: 'Objetivos',
  lead: 'Um valor para juntar, sem prazo. Aporte não é gasto: não muda o saldo do mês.',
  newObjective: 'Novo objetivo',
  editObjective: 'Editar objetivo',
  name: 'Nome',
  namePlaceholder: 'Ex.: Viagem',
  target: 'Valor alvo',
  featured: 'Destacar na Visão mensal',
  featuredTag: 'Em destaque',
  save: 'Salvar objetivo',
  remove: 'Excluir objetivo',
  confirmRemove: 'Excluir',
  removeHint: 'O objetivo e os aportes dele são apagados.',
  add: 'Adicionar objetivo',
  none: 'Nenhum objetivo ainda',
  deposit: 'Aportar',
  depositAmount: 'Valor do aporte',
  depositMonth: 'Aporte de',
  saveDeposit: 'Registrar aporte',
  deposits: 'Aportes',
  removeDeposit: 'Excluir aporte',
  noDeposits: 'Nenhum aporte ainda',
  left: 'Falta',
  saved: 'Guardado',
  reached: 'Objetivo alcançado',
  of: 'de',
  panel: 'Objetivo',
  yes: 'Sim',
  no: 'Não',
} as const;

export const OPENING_TEXTS = {
  open: 'Saldo inicial',
  amount: 'Quanto havia',
  from: 'Vale a partir de',
  hint: 'O saldo acumulado recomeça deste valor neste mês. Use o sinal de menos para uma dívida.',
  save: 'Salvar saldo inicial',
  remove: 'Remover saldo inicial',
  confirmRemove: 'Remover',
  removeHint: 'O saldo acumulado volta a somar só entradas e gastos.',
} as const;

export interface ObjectiveRow {
  objective: ObjectiveView;
  savedCents: number;
  leftCents: number;
  percent: number;
  reached: boolean;
  deposits: DepositView[];
}

export interface ObjectiveFormValues {
  name: string;
  target: string;
  featured: boolean;
}

export interface OpeningFormValues {
  amount: string;
}

const live = <Row extends { deleted: boolean }>(rows: Row[]): Row[] =>
  rows.filter((row) => !row.deleted);

export function objectiveRows(
  objectives: ObjectiveView[],
  deposits: DepositView[],
): ObjectiveRow[] {
  return live(objectives)
    .map((objective) => {
      const mine = live(deposits)
        .filter((item) => item.objectiveId === objective.id)
        .sort((a, b) => monthsBetween(a.month, b.month));
      const savedCents = mine.reduce((sum, item) => sum + item.amountCents, 0);
      return {
        objective,
        savedCents,
        leftCents: Math.max(0, objective.targetCents - savedCents),
        percent: coverage(savedCents, objective.targetCents),
        reached: savedCents >= objective.targetCents,
        deposits: mine,
      };
    })
    .sort(
      (a, b) =>
        Number(b.objective.featured) - Number(a.objective.featured) ||
        compareText(a.objective.name, b.objective.name),
    );
}

export function objectiveProgress(
  row: ObjectiveRow,
  money: Money = formatCents,
): string {
  return `${money(row.savedCents)} ${OBJECTIVE_TEXTS.of} ${money(row.objective.targetCents)}`;
}

export function featuredObjective(rows: ObjectiveRow[]): ObjectiveRow | null {
  return rows.find((row) => row.objective.featured) ?? null;
}

export function emptyObjectiveForm(
  objectives: ObjectiveView[],
): ObjectiveFormValues {
  return { name: '', target: '', featured: live(objectives).length === 0 };
}

export function objectiveFormOf(objective: ObjectiveView): ObjectiveFormValues {
  return {
    name: objective.name,
    target: formatAmount(objective.targetCents),
    featured: objective.featured,
  };
}

export function buildObjective(
  values: ObjectiveFormValues,
): Built<ObjectiveFields> {
  const name = values.name.trim();
  const missingName = nameMissing(name);
  if (missingName) return { missing: missingName };
  const targetCents = parseCents(values.target);
  if (targetCents === null) return { missing: 'Informe o valor alvo' };
  return { fields: { name, targetCents, featured: values.featured } };
}

export function buildDeposit(
  amount: string,
  objectiveId: string,
  month: YearMonth,
): Built<DepositFields> {
  const amountCents = parseCents(amount);
  if (amountCents === null) return { missing: 'Informe o valor' };
  return { fields: { objectiveId, month, amountCents } };
}

export function openingOf(
  openingBalances: OpeningBalanceView[],
): OpeningBalanceView | null {
  return live(openingBalances)[0] ?? null;
}

export function countedOpening(view: {
  openingBalances: OpeningBalanceView[];
  filtering: boolean;
  filteringIncomes: boolean;
}): OpeningBalanceView | null {
  return view.filtering || view.filteringIncomes
    ? null
    : openingOf(view.openingBalances);
}

export function openingFormOf(
  opening: OpeningBalanceView | null,
): OpeningFormValues {
  return { amount: opening ? formatAmount(opening.amountCents) : '' };
}

export function buildOpening(
  values: OpeningFormValues,
  month: YearMonth,
): Built<OpeningBalanceFields> {
  const amountCents = parseSignedCents(values.amount);
  if (amountCents === null) return { missing: 'Informe o saldo' };
  return { fields: { month, amountCents } };
}
