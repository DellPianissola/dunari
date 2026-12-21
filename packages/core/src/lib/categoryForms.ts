import type { CategoryFields, CategoryView } from '@dunari/contracts/ledger';
import {
  activeCategories,
  CATEGORY_NAME_MAX_LENGTH,
  type CategoryColor,
  categoryColorKey,
  type CategoryIcon,
  categoryIconKey,
  colorPicker,
} from './categories';
import type { Built } from './entryForms';
import { plainText } from './text';

export const CATEGORY_TEXTS = {
  open: 'Categorias',
  newCategory: 'Nova categoria',
  editCategory: 'Editar categoria',
  name: 'Nome',
  namePlaceholder: 'Ex.: Pet',
  color: 'Cor',
  icon: 'Ícone',
  save: 'Salvar categoria',
  remove: 'Arquivar categoria',
  confirmRemove: 'Arquivar',
  removeHint:
    'A categoria some das escolhas e continua nos gastos antigos e nos totais.',
  add: 'Adicionar categoria',
  back: 'Voltar para as categorias',
  archived: 'Arquivadas',
  restore: 'Reativar',
  nameTaken: 'Já existe uma categoria com esse nome',
  lastActive: 'O espaço precisa de ao menos uma categoria ativa.',
} as const;

export const COLOR_LABELS: Record<CategoryColor, string> = {
  copper: 'Cobre',
  sand: 'Areia',
  teal: 'Petróleo',
  sage: 'Sálvia',
  rust: 'Ferrugem',
  plum: 'Ameixa',
  sky: 'Céu',
  olive: 'Oliva',
  rose: 'Rosa',
  slate: 'Ardósia',
};

export const ICON_LABELS: Record<CategoryIcon, string> = {
  home: 'Casa',
  cart: 'Carrinho',
  car: 'Carro',
  receipt: 'Recibo',
  ticket: 'Ingresso',
  utensils: 'Talheres',
  heart: 'Coração',
  repeat: 'Repetição',
  bag: 'Sacola',
  dots: 'Outros',
};

export interface CategoryFormValues {
  name: string;
  color: CategoryColor;
  icon: CategoryIcon;
}

export function emptyCategoryForm(
  categories: CategoryView[],
): CategoryFormValues {
  return { name: '', color: colorPicker(categories)(), icon: 'dots' };
}

export function categoryFormOf(category: CategoryView): CategoryFormValues {
  return {
    name: category.name,
    color: categoryColorKey(category.color),
    icon: categoryIconKey(category.icon),
  };
}

function nameTaken(
  categories: CategoryView[],
  name: string,
  ownId: string | undefined,
): boolean {
  return activeCategories(categories).some(
    (other) => other.id !== ownId && plainText(other.name) === plainText(name),
  );
}

export function buildCategory(
  values: CategoryFormValues,
  categories: CategoryView[],
  original: CategoryView | null = null,
): Built<CategoryFields> {
  const name = values.name.trim();
  if (!name) return { missing: 'Informe o nome' };
  if (name.length > CATEGORY_NAME_MAX_LENGTH) {
    return { missing: `Nome com até ${CATEGORY_NAME_MAX_LENGTH} caracteres` };
  }
  if (nameTaken(categories, name, original?.id)) {
    return { missing: CATEGORY_TEXTS.nameTaken };
  }
  return {
    fields: { name, color: values.color, icon: values.icon, archived: false },
  };
}

export function archiveRefusal(categories: CategoryView[]): string | null {
  return activeCategories(categories).length > 1
    ? null
    : CATEGORY_TEXTS.lastActive;
}

export function restoreRefusal(
  categories: CategoryView[],
  category: CategoryView,
): string | null {
  return nameTaken(categories, category.name, category.id)
    ? CATEGORY_TEXTS.nameTaken
    : null;
}

export function categoryWrite(
  category: CategoryView,
  archived: boolean,
): CategoryFields {
  const { name, color, icon } = category;
  return { name, color, icon, archived };
}
