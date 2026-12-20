import { isYearMonth } from '../../common/month';
import { hasControlCharacter } from '../../common/text';
import { isUuid } from '../../common/uuid';

export const LEDGER_LIMITS = {
  nameMaxLength: 80,
  maxCents: 999_999_999,
  maxOperations: 200,
  installments: { min: 2, max: 24 },
  day: { min: 1, max: 31 },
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
}

export interface IncomeFields {
  name: string;
  month: string;
  amountCents: number;
  memberId: string | null;
}

export type ChangeOperation = { opId: string } & (
  | { type: 'expense.put'; id: string; data: ExpenseFields }
  | { type: 'expense.delete'; id: string }
  | { type: 'income.put'; id: string; data: IncomeFields }
  | { type: 'income.delete'; id: string }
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

function nameViolation(name: unknown): string | null {
  if (typeof name !== 'string' || !name.trim()) return 'Informe o nome.';
  if (hasControlCharacter(name)) return 'O nome tem caracteres inválidos.';
  return name.trim().length > LEDGER_LIMITS.nameMaxLength
    ? `O nome aceita no máximo ${LEDGER_LIMITS.nameMaxLength} caracteres.`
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
      return { ok: true, operation: { opId, type, id } };
    case 'expense.put': {
      if (!isRecord(data)) return refuse(INVALID);
      const violation = expenseViolation(data);
      return violation
        ? refuse(violation)
        : {
            ok: true,
            operation: { opId, type, id, data: expenseFields(data) },
          };
    }
    case 'income.put': {
      if (!isRecord(data)) return refuse(INVALID);
      const violation = incomeViolation(data);
      return violation
        ? refuse(violation)
        : { ok: true, operation: { opId, type, id, data: incomeFields(data) } };
    }
    default:
      return refuse('Operação desconhecida. Atualize o aplicativo.');
  }
}
