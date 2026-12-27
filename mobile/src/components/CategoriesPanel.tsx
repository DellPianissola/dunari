import type { CategoryView } from '@dunari/contracts/ledger';
import {
  activeCategories,
  archivedCategories,
  CATEGORY_ICONS,
  CATEGORY_NAME_MAX_LENGTH,
} from '@dunari/core/lib/categories';
import {
  archiveRefusal,
  buildCategory,
  CATEGORY_TEXTS,
  categoryFormOf,
  categoryWrite,
  emptyCategoryForm,
  ICON_LABELS,
  restoreRefusal,
} from '@dunari/core/lib/categoryForms';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { categoryHex, useTheme } from '../theme/theme';
import { MutedLine } from './Card';
import { CategoryBadge } from './CategoryBadge';
import { CATEGORY_ICON_NAMES } from './categoryIcons';
import { ColorField } from './ColorField';
import { EntryForm, useFormValues } from './EntrySheet';
import { ManageList } from './ManageList';
import { Select } from './Select';
import { TextField } from './TextField';

interface FormProps {
  target: CategoryView | null;
  onSaved?: (id: string) => void;
  onDone: () => void;
}

export function CategoryForm({ target: category, onSaved, onDone }: FormProps) {
  const { name: theme } = useTheme();
  const { categories, saveCategory } = useSpace();
  const { values, set } = useFormValues(() =>
    category ? categoryFormOf(category) : emptyCategoryForm(categories),
  );
  const stuck = category ? archiveRefusal(categories) : null;
  const tone = categoryHex(values.color, theme);

  return (
    <EntryForm
      built={buildCategory(values, categories, category)}
      labels={CATEGORY_TEXTS}
      onSave={(fields) => {
        const id = saveCategory(category, fields);
        onSaved?.(id);
      }}
      onRemove={
        category && !stuck
          ? () => saveCategory(category, categoryWrite(category, true))
          : undefined
      }
      onClose={onDone}
    >
      <TextField
        label={CATEGORY_TEXTS.name}
        placeholder={CATEGORY_TEXTS.namePlaceholder}
        maxLength={CATEGORY_NAME_MAX_LENGTH}
        value={values.name}
        onChangeText={(name) => set({ name })}
      />
      <ColorField value={values.color} onChange={(color) => set({ color })} />
      <Select
        grid
        label={CATEGORY_TEXTS.icon}
        options={CATEGORY_ICONS.map((icon) => ({
          value: icon,
          label: ICON_LABELS[icon],
          icon: CATEGORY_ICON_NAMES[icon],
          tone,
        }))}
        value={values.icon}
        onChange={(icon) => set({ icon })}
      />
      {stuck ? <MutedLine text={stuck} /> : null}
    </EntryForm>
  );
}

function CategoryList({
  onEdit,
}: {
  onEdit: (category: CategoryView | null) => void;
}) {
  const { categories, saveCategory } = useSpace();

  return (
    <ManageList
      texts={CATEGORY_TEXTS}
      active={activeCategories(categories)}
      archived={archivedCategories(categories)}
      badge={(category) => <CategoryBadge category={category} />}
      refusal={(category) => restoreRefusal(categories, category)}
      onEdit={onEdit}
      onRestore={(category) =>
        saveCategory(category, categoryWrite(category, false))
      }
    />
  );
}

export type CategoriesView = 'list' | { category: CategoryView | null };

export function categoriesTitle(view: CategoriesView): string {
  if (view === 'list') return CATEGORY_TEXTS.open;
  return view.category
    ? CATEGORY_TEXTS.editCategory
    : CATEGORY_TEXTS.newCategory;
}

export function categoriesBack(view: CategoriesView): CategoriesView | null {
  return view === 'list' ? null : 'list';
}

interface Props {
  view: CategoriesView;
  onView: (view: CategoriesView) => void;
}

export function Categories({ view, onView }: Props) {
  return view === 'list' ? (
    <CategoryList onEdit={(category) => onView({ category })} />
  ) : (
    <CategoryForm target={view.category} onDone={() => onView('list')} />
  );
}
