import type {
  ExpenseFields,
  ExpenseKind,
  ExpenseView,
  IncomeFields,
  IncomeView,
  PaymentMethodView,
} from '@dunari/contracts/ledger';
import { EVERYONE, LEDGER_TEXTS } from './ledger';
import { LEDGER_LIMITS } from './limits';
import { CURRENCY, formatAmount, parseCents } from './money';
import {
  addMonths,
  lastDay,
  monthName,
  monthOf,
  type YearMonth,
  yearOf,
} from './month';
import {
  closesStatement,
  methodOf,
  PAYMENT_TEXTS,
  statementShift,
} from './paymentMethods';

export const NAME_MAX_LENGTH = LEDGER_LIMITS.nameMaxLength;

export const KIND_OPTIONS: { value: ExpenseKind; label: string }[] = [
  { value: 'ONE_OFF', label: LEDGER_TEXTS.oneOff },
  { value: 'INSTALLMENT', label: LEDGER_TEXTS.installment },
  { value: 'RECURRING', label: LEDGER_TEXTS.recurring },
];

export const ENTRY_TEXTS = {
  editExpense: 'Editar gasto',
  editIncome: 'Editar entrada',
  amount: 'Valor',
  amountPerMonth: 'Valor por mês',
  amountTotal: 'Valor total',
  amountPlaceholder: '0,00',
  currency: CURRENCY,
  name: 'Nome',
  expensePlaceholder: 'Ex.: Aluguel',
  incomePlaceholder: 'Ex.: Salário',
  category: 'Categoria',
  spentBy: 'Quem gastou',
  receivedBy: 'De quem',
  kind: 'Pagamento',
  installments: 'Parcelas',
  firstInstallment: 'Parcela deste mês',
  day: 'Dia do vencimento',
  spentDay: 'Dia',
  optional: 'Opcional',
  noDay: 'Sem dia',
  today: 'Hoje',
  save: 'Salvar',
  remove: 'Excluir',
  confirmRemove: 'Confirmar exclusão',
} as const;

export interface ExpenseFormValues {
  amount: string;
  name: string;
  categoryId: string | null;
  paidWithId: string | null;
  spentBy: string;
  kind: ExpenseKind;
  installments: string;
  firstInstallment: string;
  day: string;
}

export interface IncomeFormValues {
  amount: string;
  name: string;
  memberId: string;
}

export type Built<T> = { fields: T } | { missing: string };

export interface ExpenseWrite {
  id: string;
  fields: ExpenseFields;
}

export function emptyExpenseForm(): ExpenseFormValues {
  return {
    amount: '',
    name: '',
    categoryId: null,
    paidWithId: null,
    spentBy: EVERYONE,
    kind: 'ONE_OFF',
    installments: '2',
    firstInstallment: '1',
    day: '',
  };
}

export function expenseFormOf(expense: ExpenseView): ExpenseFormValues {
  return {
    amount: formatAmount(expense.totalCents),
    name: expense.name,
    categoryId: expense.categoryId,
    paidWithId: expense.paidWithId ?? null,
    spentBy: expense.spentById ?? EVERYONE,
    kind: expense.kind,
    installments: String(expense.installments ?? 2),
    firstInstallment: String(expense.firstInstallment ?? 1),
    day: expense.day === null ? '' : String(expense.day),
  };
}

export function incomeFormOf(income: IncomeView): IncomeFormValues {
  return {
    amount: formatAmount(income.amountCents),
    name: income.name,
    memberId: income.memberId ?? EVERYONE,
  };
}

export const wholeNumber = (text: string): number | null =>
  /^\d+$/.test(text.trim()) ? Number(text.trim()) : null;

const between = (
  value: number | null,
  min: number,
  max: number,
): value is number => value !== null && value >= min && value <= max;

export const nameMissing = (name: string): string | null => {
  if (!name) return 'Informe o nome';
  return name.length > NAME_MAX_LENGTH
    ? `Nome com até ${NAME_MAX_LENGTH} caracteres`
    : null;
};

export function amountLabel(kind: ExpenseKind): string {
  if (kind === 'INSTALLMENT') return ENTRY_TEXTS.amountTotal;
  return kind === 'RECURRING' ? ENTRY_TEXTS.amountPerMonth : ENTRY_TEXTS.amount;
}

export function asksFirstInstallment(
  kind: ExpenseKind,
  original: ExpenseView | null,
): boolean {
  return kind === 'INSTALLMENT' && original?.kind !== 'INSTALLMENT';
}

function installmentPlan(
  values: ExpenseFormValues,
  totalCents: number,
  original: ExpenseView | null,
): Built<{ installments: number; firstInstallment: number }> {
  const { min, max } = LEDGER_LIMITS.installments;
  const installments = wholeNumber(values.installments);
  if (!between(installments, min, max)) {
    return { missing: `De ${min} a ${max} parcelas` };
  }
  if (totalCents < installments) {
    return { missing: 'Valor baixo demais para parcelar' };
  }
  if (!asksFirstInstallment(values.kind, original)) {
    const firstInstallment = original?.firstInstallment ?? 1;
    return installments < firstInstallment
      ? { missing: `No mínimo ${firstInstallment} parcelas` }
      : { fields: { installments, firstInstallment } };
  }
  const firstInstallment = wholeNumber(values.firstInstallment);
  return between(firstInstallment, 1, installments)
    ? { fields: { installments, firstInstallment } }
    : { missing: 'Parcela deste mês inválida' };
}

export function buildExpense(
  values: ExpenseFormValues,
  month: YearMonth,
  original: ExpenseView | null = null,
  methods: PaymentMethodView[] = [],
): Built<ExpenseFields> {
  const totalCents = parseCents(values.amount);
  if (totalCents === null) return { missing: 'Informe o valor' };
  const name = values.name.trim();
  const missingName = nameMissing(name);
  if (missingName) return { missing: missingName };
  if (!values.categoryId) return { missing: 'Escolha a categoria' };

  const day = values.day.trim() === '' ? null : wholeNumber(values.day);
  const { min: dayMin, max: dayMax } = LEDGER_LIMITS.day;
  if (values.day.trim() !== '' && !between(day, dayMin, dayMax)) {
    return { missing: `Dia entre ${dayMin} e ${dayMax}` };
  }

  const plan =
    values.kind === 'INSTALLMENT'
      ? installmentPlan(values, totalCents, original)
      : { fields: { installments: null, firstInstallment: null } };
  if ('missing' in plan) return plan;

  const asked =
    !original ||
    day !== original.day ||
    values.paidWithId !== (original.paidWithId ?? null);
  const afterClosing = asked
    ? statementShift(
        day,
        methodOf(methods, values.paidWithId)?.closingDay ?? null,
      ) === 1
    : original.afterClosing;
  const moved = Number(afterClosing) - Number(original?.afterClosing ?? false);
  const endMonth =
    values.kind === 'RECURRING' && original?.kind === 'RECURRING'
      ? original.endMonth
      : null;

  return {
    fields: {
      name,
      categoryId: values.categoryId,
      spentById: values.spentBy === EVERYONE ? null : values.spentBy,
      startMonth: addMonths(original?.startMonth ?? month, moved),
      day,
      kind: values.kind,
      totalCents,
      ...plan.fields,
      endMonth: endMonth && addMonths(endMonth, moved),
      paidWithId: values.paidWithId,
      afterClosing,
    },
  };
}

export function dayOptions(
  month: YearMonth,
  kind: ExpenseKind,
  picked: string,
): { value: string; label: string }[] {
  const { min, max } = LEDGER_LIMITS.day;
  const offered = kind === 'ONE_OFF' ? lastDay(month) : max;
  const last = Math.min(max, Math.max(offered, wholeNumber(picked) ?? 0));
  return Array.from({ length: last - min + 1 }, (_, at) => {
    const day = String(min + at);
    return { value: day, label: day };
  });
}

export const TODAY_OPTION = 'today';

export function todayOption(
  month: YearMonth,
  today: Date,
): { value: string; label: string } | null {
  return month === monthOf(today)
    ? { value: TODAY_OPTION, label: ENTRY_TEXTS.today }
    : null;
}

export function pickedDay(value: string, today: Date): string {
  return value === TODAY_OPTION ? String(today.getDate()) : value;
}

export function dayLabel(
  methods: PaymentMethodView[],
  paidWithId: string | null,
  kind: ExpenseKind,
): string {
  if (closesStatement(methods, paidWithId)) return PAYMENT_TEXTS.purchaseDay;
  return kind === 'ONE_OFF' ? ENTRY_TEXTS.spentDay : ENTRY_TEXTS.day;
}

export function statementNote(
  built: Built<ExpenseFields>,
  month: YearMonth,
  original: ExpenseView | null,
): string | null {
  if ('missing' in built) return null;
  const { startMonth } = built.fields;
  return startMonth === (original?.startMonth ?? month)
    ? null
    : `Entra em ${monthName(startMonth).toLowerCase()} de ${yearOf(startMonth)}`;
}

export function fieldsOf<Row extends { id: string; deleted: boolean }>(
  row: Row,
): Omit<Row, 'id' | 'deleted'> {
  const { id: _id, deleted: _deleted, ...fields } = row;
  return fields;
}

export function expenseWrites(
  original: ExpenseView | null,
  fields: ExpenseFields,
  month: YearMonth,
  newId: () => string,
): ExpenseWrite[] {
  if (!original) return [{ id: newId(), fields }];
  const startsNewPrice =
    original.kind === 'RECURRING' &&
    fields.kind === 'RECURRING' &&
    fields.totalCents !== original.totalCents &&
    month > original.startMonth &&
    (original.endMonth === null || month <= original.endMonth);
  if (!startsNewPrice) return [{ id: original.id, fields }];
  return [
    {
      id: original.id,
      fields: { ...fieldsOf(original), endMonth: addMonths(month, -1) },
    },
    { id: newId(), fields: { ...fields, startMonth: month } },
  ];
}

export function buildIncome(
  values: IncomeFormValues,
  month: YearMonth,
): Built<IncomeFields> {
  const amountCents = parseCents(values.amount);
  if (amountCents === null) return { missing: 'Informe o valor' };
  const name = values.name.trim();
  const missingName = nameMissing(name);
  if (missingName) return { missing: missingName };
  return {
    fields: {
      name,
      month,
      amountCents,
      memberId: values.memberId === EVERYONE ? null : values.memberId,
    },
  };
}
