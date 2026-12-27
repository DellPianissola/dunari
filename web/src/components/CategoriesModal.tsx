import { type FormEvent, useState } from 'react';
import { TextInput } from '@mantine/core';
import { IconArrowLeft } from '@tabler/icons-react';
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
  type CategoryFormValues,
  categoryFormOf,
  categoryWrite,
  emptyCategoryForm,
  ICON_LABELS,
  restoreRefusal,
} from '@dunari/core/lib/categoryForms';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { categoryColor, ICON_SIZE } from '../theme';
import { CategoryBadge, CategoryIcon } from './CategoryIcon';
import { ColorField } from './ColorField';
import { ChoiceGroup, EntryFooter } from './EntryFormParts';
import { ManageList, ManageModal } from './ManageModal';
import { Form } from './Form';

interface FormProps {
  category: CategoryView | null;
  name?: string;
  onBack?(): void;
  onDone(id?: string): void;
}

export function CategoryForm({
  category,
  name = '',
  onBack,
  onDone,
}: FormProps) {
  const { categories, saveCategory } = useSpace();
  const [values, setValues] = useState<CategoryFormValues>(() =>
    category
      ? categoryFormOf(category)
      : { ...emptyCategoryForm(categories), name },
  );
  const set = (patch: Partial<CategoryFormValues>) =>
    setValues((current) => ({ ...current, ...patch }));
  const built = buildCategory(values, categories, category);
  const stuck = category ? archiveRefusal(categories) : null;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!('fields' in built)) return;
    onDone(saveCategory(category, built.fields));
  }

  return (
    <Form onSubmit={submit}>
      {onBack && (
        <button type="button" className="dunari-link" onClick={onBack}>
          <IconArrowLeft aria-hidden size={ICON_SIZE.sm} />
          {CATEGORY_TEXTS.back}
        </button>
      )}
      <TextInput
        label={CATEGORY_TEXTS.name}
        placeholder={CATEGORY_TEXTS.namePlaceholder}
        size="md"
        maxLength={CATEGORY_NAME_MAX_LENGTH}
        data-autofocus
        value={values.name}
        onChange={(event) => set({ name: event.currentTarget.value })}
      />
      <ColorField value={values.color} onChange={(color) => set({ color })} />
      <ChoiceGroup
        compact
        legend={CATEGORY_TEXTS.icon}
        options={CATEGORY_ICONS.map((icon) => ({
          value: icon,
          label: ICON_LABELS[icon],
          tone: categoryColor(values.color),
          icon: <CategoryIcon category={{ icon }} />,
        }))}
        value={values.icon}
        onChange={(icon) => set({ icon: icon as CategoryFormValues['icon'] })}
      />
      {stuck && <p className="dunari-caption">{stuck}</p>}
      <EntryFooter
        missing={'missing' in built ? built.missing : null}
        labels={CATEGORY_TEXTS}
        onRemove={
          category && !stuck
            ? () => {
                saveCategory(category, categoryWrite(category, true));
                onDone();
              }
            : undefined
        }
      />
    </Form>
  );
}

function CategoryList({
  onEdit,
}: {
  onEdit(category: CategoryView | null): void;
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

const TITLES = {
  open: CATEGORY_TEXTS.open,
  create: CATEGORY_TEXTS.newCategory,
  edit: CATEGORY_TEXTS.editCategory,
};

export function CategoriesModal({
  opened,
  onClose,
}: {
  opened: boolean;
  onClose(): void;
}) {
  return (
    <ManageModal<CategoryView>
      opened={opened}
      onClose={onClose}
      titles={TITLES}
      list={(onEdit) => <CategoryList onEdit={onEdit} />}
      form={(category, onDone) => (
        <CategoryForm category={category} onBack={onDone} onDone={onDone} />
      )}
    />
  );
}
