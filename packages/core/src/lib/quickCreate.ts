import { CATEGORY_TEXTS } from './categoryForms';
import { PAYMENT_TEXTS } from './paymentMethods';
import { plainText } from './text';

export const CREATE = 'create';

export type CreateKind = 'category' | 'paymentMethod';

export interface Creating {
  kind: CreateKind;
  name: string;
  done(id: string): void;
}

export const CREATE_TEXTS: Record<CreateKind, { add: string; title: string }> =
  {
    category: { add: CATEGORY_TEXTS.add, title: CATEGORY_TEXTS.newCategory },
    paymentMethod: { add: PAYMENT_TEXTS.add, title: PAYMENT_TEXTS.newMethod },
  };

export const createOption = (
  kind: CreateKind,
): { value: typeof CREATE; label: string } => ({
  value: CREATE,
  label: CREATE_TEXTS[kind].add,
});

export function newName(typed: string, taken: string[]): string {
  const name = typed.trim();
  return taken.some((label) => plainText(label) === plainText(name))
    ? ''
    : name;
}
