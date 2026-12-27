import { isYearMonth } from '../../common/month';
import { hasControlCharacter } from '../../common/text';
import { isUuid } from '../../common/uuid';
import {
  CATEGORY_COLORS,
  CATEGORY_ICONS,
  CATEGORY_NAME_MAX_LENGTH,
  CUSTOM_COLOR,
} from '../../spaces/domain/default-categories';

export const LEDGER_LIMITS = {
  nameMaxLength: 80,
  maxCents: 999_999_999,
  maxOperations: 200,
  installments: { min: 2, max: 24 },
  day: { min: 1, max: 31 },
} as const;

export const PAYMENT_METHOD_LIMITS = {
  nameMaxLength: 40,
  closingDay: { min: 1, max: 31 },
} as const;

export const GOAL_LIMITS = {
  maxPercentBps: 10_000,
} as const;

export const MAX_OPERATIONS = LEDGER_LIMITS.maxOperations;

export type ExpenseKind = 'ONE_OFF' | 'INSTALLMENT' | 'RECURRING';

export interface ExpenseFields {
  name: string;
  categoryId: string;
  spentById: string | null;
  startMonth: string;
  day: number | null;
  kind: ExpenseKind;
  totalCents: number;
  installments: number | null;
  firstInstallment: number | null;
  endMonth: string | null;
  paidWithId: string | null;
  afterClosing: boolean;
}

export interface IncomeFields {
  name: string;
  month: string;
  amountCents: number;
  memberId: string | null;
}

export interface CategoryFields {
  name: string;
  color: string;
  icon: string;
  archived: boolean;
}

export interface PaymentMethodFields {
  name: string;
  color: string;
  ownerId: string | null;
  closingDay: number | null;
  archived: boolean;
}

export interface GoalFields {
  name: string;
  fixedCents: number;
  percentBps: number;
  startMonth: string;
  endMonth: string | null;
}

export interface ContributionFields {
  goalId: string;
  month: string;
  amountCents: number;
}

export interface BudgetFields {
  categoryId: string;
  fixedCents: number;
  percentBps: number;
  startMonth: string;
  endMonth: string | null;
}

export interface ObjectiveFields {
  name: string;
  targetCents: number;
  featured: boolean;
}

export interface DepositFields {
  objectiveId: string;
  month: string;
  amountCents: number;
}

export interface OpeningBalanceFields {
  month: string;
  amountCents: number;
}

export type ChangeOperation = { opId: string } & (
  | { type: 'expense.put'; id: string; data: ExpenseFields }
  | { type: 'expense.delete'; id: string }
  | { type: 'income.put'; id: string; data: IncomeFields }
  | { type: 'income.delete'; id: string }
  | { type: 'category.put'; id: string; data: CategoryFields }
  | { type: 'paymentMethod.put'; id: string; data: PaymentMethodFields }
  | { type: 'goal.put'; id: string; data: GoalFields }
  | { type: 'goal.delete'; id: string }
  | { type: 'contribution.put'; id: string; data: ContributionFields }
  | { type: 'contribution.delete'; id: string }
  | { type: 'budget.put'; id: string; data: BudgetFields }
  | { type: 'budget.delete'; id: string }
  | { type: 'objective.put'; id: string; data: ObjectiveFields }
  | { type: 'objective.delete'; id: string }
  | { type: 'deposit.put'; id: string; data: DepositFields }
  | { type: 'deposit.delete'; id: string }
  | { type: 'opening.put'; id: string; data: OpeningBalanceFields }
  | { type: 'opening.delete'; id: string }
);

export type ParsedOperation =
  | { ok: true; operation: ChangeOperation }
  | { ok: false; opId: string; id: string; reason: string };

const INVALID = 'Operação inválida.';

type Raw = Record<string, unknown>;

const isRecord = (value: unknown): value is Raw =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isUuidOrNull = (value: unknown): value is string | null =>
  value === null || isUuid(value);
const textOf = (value: unknown): string =>
  typeof value === 'string' ? value : '';
const intBetween = (
  value: unknown,
  min: number,
  max: number,
): value is number =>
  typeof value === 'number' &&
  Number.isInteger(value) &&
  value >= min &&
  value <= max;

function nameViolation(
  name: unknown,
  maxLength: number = LEDGER_LIMITS.nameMaxLength,
): string | null {
  if (typeof name !== 'string' || !name.trim()) return 'Informe o nome.';
  if (hasControlCharacter(name)) return 'O nome tem caracteres inválidos.';
  return name.trim().length > maxLength
    ? `O nome aceita no máximo ${maxLength} caracteres.`
    : null;
}

function centsViolation(cents: unknown): string | null {
  return intBetween(cents, 1, LEDGER_LIMITS.maxCents)
    ? null
    : 'Informe um valor maior que zero.';
}

function kindViolation(data: Raw): string | null {
  const { installments, firstInstallment, endMonth, startMonth } = data;
  switch (data.kind) {
    case 'ONE_OFF':
      return installments === null &&
        firstInstallment === null &&
        endMonth === null
        ? null
        : 'Gasto à vista não tem parcelas nem fim.';
    case 'INSTALLMENT': {
      const { min, max } = LEDGER_LIMITS.installments;
      if (!intBetween(installments, min, max)) {
        return `O parcelamento vai de ${min} a ${max} parcelas.`;
      }
      if (!intBetween(firstInstallment, 1, installments)) {
        return 'A parcela inicial não existe neste parcelamento.';
      }
      if ((data.totalCents as number) < installments) {
        return 'O valor precisa dar pelo menos um centavo por parcela.';
      }
      return endMonth === null ? null : 'Gasto parcelado não tem mês de fim.';
    }
    case 'RECURRING':
      if (installments !== null || firstInstallment !== null) {
        return 'Gasto recorrente não tem parcelas.';
      }
      if (endMonth === null) return null;
      return isYearMonth(endMonth) && endMonth >= (startMonth as string)
        ? null
        : 'O fim precisa ser no mês de início ou depois.';
    default:
      return 'Tipo de gasto inválido.';
  }
}

export function expenseViolation(data: Raw): string | null {
  const { min, max } = LEDGER_LIMITS.day;
  return (
    nameViolation(data.name) ??
    centsViolation(data.totalCents) ??
    (isUuid(data.categoryId) ? null : 'Escolha uma categoria.') ??
    (isUuidOrNull(data.spentById) ? null : 'Quem gastou é inválido.') ??
    (isYearMonth(data.startMonth) ? null : 'Mês inválido.') ??
    (data.day === null || intBetween(data.day, min, max)
      ? null
      : 'Dia inválido.') ??
    (isUuidOrNull(data.paidWithId ?? null)
      ? null
      : 'Forma de pagamento inválida.') ??
    (data.afterClosing === undefined || typeof data.afterClosing === 'boolean'
      ? null
      : 'Fechamento inválido.') ??
    kindViolation(data)
  );
}

export function incomeViolation(data: Raw): string | null {
  return (
    nameViolation(data.name) ??
    centsViolation(data.amountCents) ??
    (isYearMonth(data.month) ? null : 'Mês inválido.') ??
    (isUuidOrNull(data.memberId) ? null : 'De quem é a entrada é inválido.')
  );
}

const oneOf = (list: readonly string[], value: unknown): value is string =>
  typeof value === 'string' && list.includes(value);

const isCategoryColor = (value: unknown): boolean =>
  oneOf(CATEGORY_COLORS, value) ||
  (typeof value === 'string' && CUSTOM_COLOR.test(value));

export function categoryViolation(data: Raw): string | null {
  return (
    nameViolation(data.name, CATEGORY_NAME_MAX_LENGTH) ??
    (isCategoryColor(data.color) ? null : 'Cor inválida.') ??
    (oneOf(CATEGORY_ICONS, data.icon) ? null : 'Ícone inválido.') ??
    archivedViolation(data)
  );
}

const archivedViolation = ({ archived }: Raw): string | null =>
  archived === undefined || typeof archived === 'boolean'
    ? null
    : 'Arquivamento inválido.';

export function paymentMethodViolation(data: Raw): string | null {
  const { nameMaxLength, closingDay } = PAYMENT_METHOD_LIMITS;
  const { min, max } = closingDay;
  return (
    nameViolation(data.name, nameMaxLength) ??
    (isCategoryColor(data.color) ? null : 'Cor inválida.') ??
    (isUuidOrNull(data.ownerId) ? null : 'Dono inválido.') ??
    (data.closingDay === null || intBetween(data.closingDay, min, max)
      ? null
      : 'Dia de fechamento inválido.') ??
    archivedViolation(data)
  );
}

function spanViolation({ startMonth, endMonth }: Raw): string | null {
  if (!isYearMonth(startMonth)) return 'Mês inválido.';
  return endMonth === null || (isYearMonth(endMonth) && endMonth >= startMonth)
    ? null
    : 'O fim precisa ser no mês de início ou depois.';
}

export function budgetViolation(data: Raw): string | null {
  return (
    (isUuid(data.categoryId) ? null : 'Escolha uma categoria.') ??
    ruleViolation(data) ??
    spanViolation(data)
  );
}

export function goalViolation(data: Raw): string | null {
  return nameViolation(data.name) ?? ruleViolation(data) ?? spanViolation(data);
}

function ruleViolation({ fixedCents, percentBps }: Raw): string | null {
  return (
    (intBetween(fixedCents, 0, LEDGER_LIMITS.maxCents)
      ? null
      : 'Valor fixo inválido.') ??
    (intBetween(percentBps, 0, GOAL_LIMITS.maxPercentBps)
      ? null
      : 'A parte das entradas vai de 0 a 100%.') ??
    (fixedCents === 0 && percentBps === 0
      ? 'Informe um valor fixo ou uma parte das entradas.'
      : null)
  );
}

export function contributionViolation(data: Raw): string | null {
  return (
    (isUuid(data.goalId) ? null : 'Escolha uma meta.') ??
    (isYearMonth(data.month) ? null : 'Mês inválido.') ??
    centsViolation(data.amountCents)
  );
}

export function objectiveViolation(data: Raw): string | null {
  return (
    nameViolation(data.name) ??
    centsViolation(data.targetCents) ??
    (data.featured === undefined || typeof data.featured === 'boolean'
      ? null
      : 'Destaque inválido.')
  );
}

export function depositViolation(data: Raw): string | null {
  return (
    (isUuid(data.objectiveId) ? null : 'Escolha um objetivo.') ??
    (isYearMonth(data.month) ? null : 'Mês inválido.') ??
    centsViolation(data.amountCents)
  );
}

export function openingViolation(data: Raw): string | null {
  const { maxCents } = LEDGER_LIMITS;
  return (
    (isYearMonth(data.month) ? null : 'Mês inválido.') ??
    (intBetween(data.amountCents, -maxCents, maxCents)
      ? null
      : 'Valor inválido.')
  );
}

function expenseFields(data: Raw): ExpenseFields {
  return {
    name: (data.name as string).trim(),
    categoryId: data.categoryId as string,
    spentById: data.spentById as string | null,
    startMonth: data.startMonth as string,
    day: data.day as number | null,
    kind: data.kind as ExpenseKind,
    totalCents: data.totalCents as number,
    installments: data.installments as number | null,
    firstInstallment: data.firstInstallment as number | null,
    endMonth: data.endMonth as string | null,
    paidWithId: (data.paidWithId ?? null) as string | null,
    afterClosing: data.afterClosing === true,
  };
}

function incomeFields(data: Raw): IncomeFields {
  return {
    name: (data.name as string).trim(),
    month: data.month as string,
    amountCents: data.amountCents as number,
    memberId: data.memberId as string | null,
  };
}

function categoryFields(data: Raw): CategoryFields {
  return {
    name: (data.name as string).trim(),
    color: data.color as string,
    icon: data.icon as string,
    archived: data.archived === true,
  };
}

function paymentMethodFields(data: Raw): PaymentMethodFields {
  return {
    name: (data.name as string).trim(),
    color: data.color as string,
    ownerId: data.ownerId as string | null,
    closingDay: data.closingDay as number | null,
    archived: data.archived === true,
  };
}

function goalFields(data: Raw): GoalFields {
  return {
    name: (data.name as string).trim(),
    fixedCents: data.fixedCents as number,
    percentBps: data.percentBps as number,
    startMonth: data.startMonth as string,
    endMonth: data.endMonth as string | null,
  };
}

function budgetFields(data: Raw): BudgetFields {
  return {
    categoryId: data.categoryId as string,
    fixedCents: data.fixedCents as number,
    percentBps: data.percentBps as number,
    startMonth: data.startMonth as string,
    endMonth: data.endMonth as string | null,
  };
}

function contributionFields(data: Raw): ContributionFields {
  return {
    goalId: data.goalId as string,
    month: data.month as string,
    amountCents: data.amountCents as number,
  };
}

function objectiveFields(data: Raw): ObjectiveFields {
  return {
    name: (data.name as string).trim(),
    targetCents: data.targetCents as number,
    featured: data.featured === true,
  };
}

function depositFields(data: Raw): DepositFields {
  return {
    objectiveId: data.objectiveId as string,
    month: data.month as string,
    amountCents: data.amountCents as number,
  };
}

function openingFields(data: Raw): OpeningBalanceFields {
  return {
    month: data.month as string,
    amountCents: data.amountCents as number,
  };
}

export type Span = Pick<GoalFields, 'startMonth' | 'endMonth'>;

export function goalCoversMonth(goal: Span, month: string): boolean {
  return (
    month >= goal.startMonth &&
    (goal.endMonth === null || month <= goal.endMonth)
  );
}

const reaches = (span: Span, month: string): boolean =>
  span.endMonth === null || span.endMonth >= month;

export const spansOverlap = (a: Span, b: Span): boolean =>
  reaches(a, b.startMonth) && reaches(b, a.startMonth);

export type Share = Span & Pick<GoalFields, 'percentBps'>;

export function sharePeakBps(span: Span, others: Share[]): number {
  const live = others.filter(
    (other) => other.percentBps > 0 && spansOverlap(other, span),
  );
  const months = [
    span.startMonth,
    ...live.map((other) => other.startMonth),
  ].filter((month) => month >= span.startMonth);
  return Math.max(
    ...months.map((month) =>
      live
        .filter((other) => other.startMonth <= month && reaches(other, month))
        .reduce((total, other) => total + other.percentBps, 0),
    ),
  );
}

const within = (inner: Span, outer: Span): boolean =>
  inner.startMonth >= outer.startMonth &&
  (outer.endMonth === null ||
    (inner.endMonth !== null && inner.endMonth <= outer.endMonth));

export const addsShare = (fields: Share, previous: Share | null): boolean =>
  fields.percentBps > 0 &&
  (previous === null ||
    fields.percentBps > previous.percentBps ||
    !within(fields, previous));

export const overShare = (fields: Share, others: Share[]): boolean =>
  fields.percentBps + sharePeakBps(fields, others) > GOAL_LIMITS.maxPercentBps;

type PutOperation = Extract<ChangeOperation, { data: unknown }>;
type PutType = PutOperation['type'];
type PutBody<T extends PutType> = Omit<
  Extract<PutOperation, { type: T }>,
  'opId' | 'id'
>;

interface PutParser<T extends PutType> {
  violation: (data: Raw) => string | null;
  body: (data: Raw) => PutBody<T>;
}

const PUTS: { [T in PutType]: PutParser<T> } = {
  'expense.put': {
    violation: expenseViolation,
    body: (data) => ({ type: 'expense.put', data: expenseFields(data) }),
  },
  'income.put': {
    violation: incomeViolation,
    body: (data) => ({ type: 'income.put', data: incomeFields(data) }),
  },
  'category.put': {
    violation: categoryViolation,
    body: (data) => ({ type: 'category.put', data: categoryFields(data) }),
  },
  'paymentMethod.put': {
    violation: paymentMethodViolation,
    body: (data) => ({
      type: 'paymentMethod.put',
      data: paymentMethodFields(data),
    }),
  },
  'goal.put': {
    violation: goalViolation,
    body: (data) => ({ type: 'goal.put', data: goalFields(data) }),
  },
  'contribution.put': {
    violation: contributionViolation,
    body: (data) => ({
      type: 'contribution.put',
      data: contributionFields(data),
    }),
  },
  'budget.put': {
    violation: budgetViolation,
    body: (data) => ({ type: 'budget.put', data: budgetFields(data) }),
  },
  'objective.put': {
    violation: objectiveViolation,
    body: (data) => ({ type: 'objective.put', data: objectiveFields(data) }),
  },
  'deposit.put': {
    violation: depositViolation,
    body: (data) => ({ type: 'deposit.put', data: depositFields(data) }),
  },
  'opening.put': {
    violation: openingViolation,
    body: (data) => ({ type: 'opening.put', data: openingFields(data) }),
  },
};

const isPutType = (type: unknown): type is PutType =>
  typeof type === 'string' && Object.hasOwn(PUTS, type);

export function parseOperation(raw: unknown): ParsedOperation {
  const given = isRecord(raw) ? raw : {};
  const refuse = (reason: string): ParsedOperation => ({
    ok: false,
    opId: textOf(given.opId),
    id: textOf(given.id),
    reason,
  });
  const { opId, id, type, data } = given;
  if (!isUuid(opId) || !isUuid(id)) return refuse(INVALID);

  switch (type) {
    case 'expense.delete':
    case 'income.delete':
    case 'goal.delete':
    case 'contribution.delete':
    case 'budget.delete':
    case 'objective.delete':
    case 'deposit.delete':
    case 'opening.delete':
      return { ok: true, operation: { opId, type, id } };
    default: {
      if (!isPutType(type)) {
        return refuse('Operação desconhecida. Atualize o aplicativo.');
      }
      if (!isRecord(data)) return refuse(INVALID);
      const put = PUTS[type];
      const violation = put.violation(data);
      return violation
        ? refuse(violation)
        : { ok: true, operation: { opId, id, ...put.body(data) } };
    }
  }
}
