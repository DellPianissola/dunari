import { Pressable, StyleSheet, Text, View } from 'react-native';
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
  categoryFormOf,
  categoryWrite,
  COLOR_LABELS,
  emptyCategoryForm,
  ICON_LABELS,
  restoreRefusal,
} from '@dunari/core/lib/categoryForms';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import {
  categoryHex,
  FONT_SIZE,
  FONTS,
  ICON_SIZE,
  OPACITY,
  SPACING,
  TOUCH_MIN,
  useTheme,
} from '../theme/theme';
import { Button } from './Button';
import { MutedLine } from './Card';
import { CategoryBadge } from './CategoryBadge';
import { CATEGORY_ICON_NAMES } from './categoryIcons';
import { Choice } from './Choice';
import { EntryForm, useFormValues } from './EntrySheet';
import { Icon } from './Icon';
import { SheetBody, SheetFooter } from './Sheet';
import { TextField } from './TextField';

interface FormProps {
  category: CategoryView | null;
  onDone: () => void;
}

function CategoryForm({ category, onDone }: FormProps) {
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
      onSave={(fields) => saveCategory(category, fields)}
      onRemove={
        category && !stuck
          ? () => saveCategory(category, categoryWrite(category, true))
          : undefined
      }
      onClose={onDone}
    >
      <Button
        label={CATEGORY_TEXTS.back}
        onPress={onDone}
        variant="quiet"
        icon="arrow-left"
      />
      <TextField
        label={CATEGORY_TEXTS.name}
        placeholder={CATEGORY_TEXTS.namePlaceholder}
        maxLength={CATEGORY_NAME_MAX_LENGTH}
        value={values.name}
        onChangeText={(name) => set({ name })}
      />
      <Choice
        label={CATEGORY_TEXTS.color}
        options={CATEGORY_COLORS.map((color) => ({
          value: color,
          label: COLOR_LABELS[color],
          icon: 'circle',
          tone: categoryHex(color, theme),
        }))}
        value={values.color}
        onChange={(color) => set({ color })}
      />
      <Choice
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
  const { colors } = useTheme();
  const { categories, saveCategory } = useSpace();
  const archived = archivedCategories(categories);

  return (
    <>
      <SheetBody>
        <View>
          {activeCategories(categories).map((category) => (
            <Pressable
              key={category.id}
              accessibilityRole="button"
              accessibilityLabel={category.name}
              onPress={() => onEdit(category)}
              style={({ pressed }) => [
                styles.row,
                {
                  borderColor: colors.border,
                  opacity: pressed ? OPACITY.pressedRow : 1,
                },
              ]}
            >
              <CategoryBadge category={category} />
              <Text
                numberOfLines={1}
                style={[styles.name, { color: colors.text }]}
              >
                {category.name}
              </Text>
              <Icon
                name="chevron-right"
                size={ICON_SIZE.lg}
                color={colors.muted}
              />
            </Pressable>
          ))}
        </View>
        {archived.length > 0 ? (
          <View>
            <Text
              accessibilityRole="header"
              style={[styles.heading, { color: colors.muted }]}
            >
              {CATEGORY_TEXTS.archived}
            </Text>
            {archived.map((category) => {
              const refusal = restoreRefusal(categories, category);
              return (
                <View
                  key={category.id}
                  style={[styles.row, { borderColor: colors.border }]}
                >
                  <CategoryBadge category={category} />
                  <View style={styles.texts}>
                    <Text
                      numberOfLines={1}
                      style={[styles.name, { color: colors.text }]}
                    >
                      {category.name}
                    </Text>
                    {refusal ? <MutedLine text={refusal} /> : null}
                  </View>
                  <Button
                    label={CATEGORY_TEXTS.restore}
                    accessibilityLabel={`${CATEGORY_TEXTS.restore}: ${category.name}`}
                    onPress={() =>
                      saveCategory(category, categoryWrite(category, false))
                    }
                    variant="quiet"
                    disabled={refusal !== null}
                  />
                </View>
              );
            })}
          </View>
        ) : null}
      </SheetBody>
      <SheetFooter>
        <Button
          label={CATEGORY_TEXTS.add}
          onPress={() => onEdit(null)}
          icon="plus"
        />
      </SheetFooter>
    </>
  );
}

export type CategoriesView = 'list' | { category: CategoryView | null };

export function categoriesTitle(view: CategoriesView): string {
  if (view === 'list') return CATEGORY_TEXTS.open;
  return view.category
    ? CATEGORY_TEXTS.editCategory
    : CATEGORY_TEXTS.newCategory;
}

interface Props {
  view: CategoriesView;
  onView: (view: CategoriesView) => void;
}

export function Categories({ view, onView }: Props) {
  return view === 'list' ? (
    <CategoryList onEdit={(category) => onView({ category })} />
  ) : (
    <CategoryForm category={view.category} onDone={() => onView('list')} />
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: TOUCH_MIN + SPACING[4],
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING[3],
    paddingVertical: SPACING[2],
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  texts: {
    flex: 1,
    gap: SPACING[0],
  },
  name: {
    flex: 1,
    fontFamily: FONTS.semibold,
    fontSize: FONT_SIZE.input,
  },
  heading: {
    fontFamily: FONTS.medium,
    fontSize: FONT_SIZE.label,
  },
});
