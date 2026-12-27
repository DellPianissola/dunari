import type {
  ExpenseView,
  PaymentMethodFields,
  PaymentMethodView,
} from '@dunari/contracts/ledger';
import type { SpaceMemberView } from '@dunari/contracts/spaces';
import { activeOf, archivedOf, listed, nameTaken, offered } from './archivable';
import {
  type CategoryColor,
  categoryColorKey,
  colorPicker,
} from './categories';
import type { Built } from './entryForms';
import {
  activeMembers,
  EVERYONE,
  type MonthEntry,
  type Share,
  shares,
  spenderName,
} from './ledger';
import { PAYMENT_METHOD_LIMITS } from './limits';

export const PAYMENT_TEXTS = {
  open: 'Contas e cartões',
  paidWith: 'Pago com',
  notSet: 'Não informar',
  panel: 'Por conta e cartão',
  newMethod: 'Nova conta ou cartão',
  editMethod: 'Editar conta ou cartão',
  name: 'Nome',
  namePlaceholder: 'Ex.: Nubank',
  color: 'Cor',
  owner: 'De quem',
  closingDay: 'Dia de fechamento',
  noClosingDay: 'Sem fechamento',
  closingHint:
    'Só para cartão de crédito. A compra feita depois deste dia entra no mês seguinte.',
  purchaseDay: 'Dia da compra',
  save: 'Salvar',
  remove: 'Arquivar',
  confirmRemove: 'Confirmar',
  removeHint: 'Some das escolhas e continua nos gastos antigos e nos totais.',
  add: 'Adicionar',
  back: 'Voltar para contas e cartões',
  archived: 'Arquivadas',
  restore: 'Reativar',
  nameTaken: 'Já existe uma com esse nome',
} as const;

export interface PaymentMethodFormValues {
  name: string;
  color: CategoryColor;
  owner: string;
  closingDay: string;
}

export const listedMethods = (methods: PaymentMethodView[]) => listed(methods);

export const activeMethods = (methods: PaymentMethodView[]) =>
  activeOf(methods);

export const archivedMethods = (methods: PaymentMethodView[]) =>
  archivedOf(methods);

export const offeredMethods = (
  methods: PaymentMethodView[],
  selectedId: string | null,
) => offered(methods, selectedId);

export const methodOf = (
  methods: PaymentMethodView[],
  id: string | null | undefined,
): PaymentMethodView | undefined =>
  id ? methods.find((method) => method.id === id) : undefined;

export function statementShift(
  day: number | null,
  closingDay: number | null,
): 0 | 1 {
  return day !== null && closingDay !== null && day > closingDay ? 1 : 0;
}

export function closesStatement(
  methods: PaymentMethodView[],
  id: string | null | undefined,
): boolean {
  return (methodOf(methods, id)?.closingDay ?? null) !== null;
}

export const dueExpenses = (
  expenses: ExpenseView[],
  methods: PaymentMethodView[],
): ExpenseView[] =>
  expenses.filter((expense) => !closesStatement(methods, expense.paidWithId));

export function emptyMethodForm(
  methods: PaymentMethodView[],
): PaymentMethodFormValues {
  return {
    name: '',
    color: colorPicker(methods)(),
    owner: EVERYONE,
    closingDay: '',
  };
}

export function methodFormOf(
  method: PaymentMethodView,
  members: SpaceMemberView[],
): PaymentMethodFormValues {
  const owned = activeMembers(members).some(
    (member) => member.userId === method.ownerId,
  );
  return {
    name: method.name,
    color: categoryColorKey(method.color),
    owner: owned && method.ownerId ? method.ownerId : EVERYONE,
    closingDay: method.closingDay === null ? '' : String(method.closingDay),
  };
}

export function closingDayOptions(): { value: string; label: string }[] {
  const { min, max } = PAYMENT_METHOD_LIMITS.closingDay;
  return Array.from({ length: max - min + 1 }, (_, index) => {
    const day = String(min + index);
    return { value: day, label: day };
  });
}

export function buildMethod(
  values: PaymentMethodFormValues,
  methods: PaymentMethodView[],
  original: PaymentMethodView | null = null,
): Built<PaymentMethodFields> {
  const { nameMaxLength, closingDay: range } = PAYMENT_METHOD_LIMITS;
  const name = values.name.trim();
  if (!name) return { missing: 'Informe o nome' };
  if (name.length > nameMaxLength) {
    return { missing: `Nome com até ${nameMaxLength} caracteres` };
  }
  if (nameTaken(methods, name, original?.id)) {
    return { missing: PAYMENT_TEXTS.nameTaken };
  }
  const typed = values.closingDay.trim();
  const closingDay = /^\d+$/.test(typed) ? Number(typed) : null;
  if (
    typed !== '' &&
    (closingDay === null || closingDay < range.min || closingDay > range.max)
  ) {
    return { missing: `Dia entre ${range.min} e ${range.max}` };
  }
  return {
    fields: {
      name,
      color: values.color,
      ownerId: values.owner === EVERYONE ? null : values.owner,
      closingDay,
      archived: false,
    },
  };
}

export function methodRestoreRefusal(
  methods: PaymentMethodView[],
  method: PaymentMethodView,
): string | null {
  return nameTaken(methods, method.name, method.id)
    ? PAYMENT_TEXTS.nameTaken
    : null;
}

export function methodWrite(
  method: PaymentMethodView,
  archived: boolean,
): PaymentMethodFields {
  const { name, color, ownerId, closingDay } = method;
  return { name, color, ownerId, closingDay, archived };
}

export const NOT_SET = '';

export function paidWithOptions(
  methods: PaymentMethodView[],
  paidWithId: string | null,
): { value: string; label: string }[] {
  return [
    { value: NOT_SET, label: PAYMENT_TEXTS.notSet },
    ...offeredMethods(methods, paidWithId).map(({ id, name }) => ({
      value: id,
      label: name,
    })),
  ];
}

export function methodLabel(
  method: PaymentMethodView,
  members: SpaceMemberView[],
): string {
  return method.ownerId
    ? `${method.name} · ${spenderName(members, method.ownerId)}`
    : method.name;
}

export function methodCaption(
  method: PaymentMethodView,
  members: SpaceMemberView[],
): string {
  return [
    method.ownerId ? spenderName(members, method.ownerId) : null,
    method.closingDay === null ? null : `Fecha dia ${method.closingDay}`,
  ]
    .filter(Boolean)
    .join(' · ');
}

export function byPaymentMethod(
  entries: MonthEntry[],
  methods: PaymentMethodView[],
): Share<PaymentMethodView>[] {
  return shares(
    entries,
    listedMethods(methods),
    (method, entry) => entry.expense.paidWithId === method.id,
  );
}
