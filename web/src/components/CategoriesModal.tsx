import { type FormEvent, useState } from 'react';
import { Modal, TextInput } from '@mantine/core';
import { IconArrowLeft, IconPlus } from '@tabler/icons-react';
import type { CategoryView } from '@dunari/contracts/ledger';
import {
  activeCategories,
  archivedCategories,
  CATEGORY_COLORS,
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
  COLOR_LABELS,
  emptyCategoryForm,
  ICON_LABELS,
  restoreRefusal,
} from '@dunari/core/lib/categoryForms';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { categoryColor, ICON_SIZE } from '../theme';
import { CategoryBadge, CategoryIcon } from './CategoryIcon';
import { ChoiceGroup, EntryFooter } from './EntryFormParts';

const COLOR_OPTIONS = CATEGORY_COLORS.map((color) => ({
  value: color,
  label: COLOR_LABELS[color],
  tone: categoryColor(color),
  icon: <i aria-hidden className="dunari-swatch" />,
}));

interface FormProps {
  category: CategoryView | null;
  onDone(): void;
}

function CategoryForm({ category, onDone }: FormProps) {
  const { categories, saveCategory } = useSpace();
  const [values, setValues] = useState<CategoryFormValues>(() =>
    category ? categoryFormOf(category) : emptyCategoryForm(categories),
  );
  const set = (patch: Partial<CategoryFormValues>) =>
    setValues((current) => ({ ...current, ...patch }));
  const built = buildCategory(values, categories, category);
  const stuck = category ? archiveRefusal(categories) : null;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!('fields' in built)) return;
    saveCategory(category, built.fields);
    onDone();
  }

  return (
    <form className="dunari-form" onSubmit={submit} noValidate>
      <button type="button" className="dunari-link" onClick={onDone}>
        <IconArrowLeft aria-hidden size={ICON_SIZE.sm} />
        {CATEGORY_TEXTS.back}
      </button>
      <TextInput
        label={CATEGORY_TEXTS.name}
        placeholder={CATEGORY_TEXTS.namePlaceholder}
        size="md"
        maxLength={CATEGORY_NAME_MAX_LENGTH}
        data-autofocus
        value={values.name}
        onChange={(event) => set({ name: event.currentTarget.value })}
      />
      <ChoiceGroup
        legend={CATEGORY_TEXTS.color}
        options={COLOR_OPTIONS}
        value={values.color}
        onChange={(color) =>
          set({ color: color as CategoryFormValues['color'] })
        }
      />
      <ChoiceGroup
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
    </form>
  );
}

function CategoryList({
  onEdit,
}: {
  onEdit(category: CategoryView | null): void;
}) {
  const { categories, saveCategory } = useSpace();
  const archived = archivedCategories(categories);

  return (
    <div className="dunari-form">
      <ul className="dunari-category-rows" aria-label={CATEGORY_TEXTS.open}>
        {activeCategories(categories).map((category) => (
          <li key={category.id}>
            <button type="button" onClick={() => onEdit(category)}>
              <CategoryBadge category={category} />
              <strong>{category.name}</strong>
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className="dunari-add" onClick={() => onEdit(null)}>
        <IconPlus aria-hidden size={ICON_SIZE.sm} />
        {CATEGORY_TEXTS.add}
      </button>
      {archived.length > 0 && (
        <section aria-label={CATEGORY_TEXTS.archived}>
          <p className="dunari-eyebrow">{CATEGORY_TEXTS.archived}</p>
          <ul className="dunari-category-rows">
            {archived.map((category) => {
              const refusal = restoreRefusal(categories, category);
              return (
                <li key={category.id}>
                  <span>
                    <CategoryBadge category={category} />
                    <span className="dunari-ledger-name">
                      <strong>{category.name}</strong>
                      {refusal && <small>{refusal}</small>}
                    </span>
                  </span>
                  <button
                    type="button"
                    className="dunari-link"
                    aria-label={`${CATEGORY_TEXTS.restore}: ${category.name}`}
                    disabled={refusal !== null}
                    onClick={() =>
                      saveCategory(category, categoryWrite(category, false))
                    }
                  >
                    {CATEGORY_TEXTS.restore}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}

type View = { category: CategoryView | null } | null;

function titleOf(view: View): string {
  if (!view) return CATEGORY_TEXTS.open;
  return view.category
    ? CATEGORY_TEXTS.editCategory
    : CATEGORY_TEXTS.newCategory;
}

export function CategoriesModal({
  opened,
  onClose,
}: {
  opened: boolean;
  onClose(): void;
}) {
  const [view, setView] = useState<View>(null);
  const close = () => {
    setView(null);
    onClose();
  };

  return (
    <Modal opened={opened} onClose={close} title={titleOf(view)} centered>
      {view ? (
        <CategoryForm
          key={view.category?.id}
          category={view.category}
          onDone={() => setView(null)}
        />
      ) : (
        <CategoryList onEdit={(category) => setView({ category })} />
      )}
    </Modal>
  );
}
