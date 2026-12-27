import type { PaymentMethodView } from '@dunari/contracts/ledger';

export const method = (
  over: Partial<PaymentMethodView> = {},
): PaymentMethodView => ({
  id: 'card',
  name: 'Nubank',
  color: 'plum',
  ownerId: null,
  closingDay: null,
  position: 0,
  archived: false,
  deleted: false,
  ...over,
});
