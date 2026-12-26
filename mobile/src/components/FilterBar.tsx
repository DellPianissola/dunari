import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import {
  categoryColorKey,
  categoryIconKey,
  listedCategories,
} from '@dunari/core/lib/categories';
import { KIND_OPTIONS, NAME_MAX_LENGTH } from '@dunari/core/lib/entryForms';
import { ENTRY_ORDER_TEXTS, ENTRY_ORDERS } from '@dunari/core/lib/entryGroups';
import {
  FILTER_TEXTS,
  filtersLabel,
  isFiltering,
  NO_FILTER,
  pickedCount,
} from '@dunari/core/lib/filters';
import { isShared, spenderOptions } from '@dunari/core/lib/ledger';
import { useLedgerFilter } from '@dunari/core/sync/ledgerFilter';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { useSettle } from '../motion';
import { APP_TEXTS } from '../texts';
import {
  BORDER_WIDTH,
  categoryHex,
  FONT_SIZE,
  FONTS,
  ICON_SIZE,
  PILL_RADIUS,
  SPACING,
  TOUCH_MIN,
  useTheme,
} from '../theme/theme';
import { Button } from './Button';
import { CATEGORY_ICON_NAMES } from './categoryIcons';
import { Icon } from './Icon';
import { Select, SelectMany } from './Select';
import { Sheet, SheetBody, SheetFooter } from './Sheet';

export function FilterBar({ sortable = false }: { sortable?: boolean }) {
  const { name, colors } = useTheme();
  const { categories, space } = useSpace();
  const { filter, setFilter, order, setOrder } = useLedgerFilter();
  const [open, setOpen] = useState(false);
  const count = pickedCount(filter);
  const active = count > 0;

  const settle = useSettle();
  const clear = () => {
    settle();
    setFilter(NO_FILTER);
  };

  return (
    <View style={styles.bar}>
      <View
        style={[
          styles.search,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Icon name="magnify" size={ICON_SIZE.lg} color={colors.muted} />
        <TextInput
          accessibilityLabel={FILTER_TEXTS.search}
          placeholder={FILTER_TEXTS.searchHint}
          placeholderTextColor={colors.muted}
          selectionColor={colors.accent}
          maxLength={NAME_MAX_LENGTH}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          value={filter.name}
          onChangeText={(text) => setFilter({ ...filter, name: text })}
          style={[styles.input, { color: colors.text }]}
        />
        {filter.name ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={FILTER_TEXTS.clearSearch}
            onPress={() => setFilter({ ...filter, name: '' })}
            style={styles.clear}
          >
            <Icon name="close" size={ICON_SIZE.md} color={colors.muted} />
          </Pressable>
        ) : null}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={filtersLabel(filter)}
        onPress={() => setOpen(true)}
        style={[
          styles.filters,
          {
            backgroundColor: active ? colors.accent : colors.surface,
            borderColor: active ? colors.accent : colors.border,
          },
        ]}
      >
        <Icon
          name="tune-variant"
          size={ICON_SIZE.lg}
          color={active ? colors.onAccent : colors.text}
        />
        {active ? (
          <Text style={[styles.count, { color: colors.onAccent }]}>
            {count}
          </Text>
        ) : null}
      </Pressable>
      <Sheet
        visible={open}
        title={FILTER_TEXTS.filters}
        onClose={() => setOpen(false)}
      >
        <SheetBody>
          {sortable ? (
            <Select
              label={ENTRY_ORDER_TEXTS.order}
              options={[...ENTRY_ORDERS]}
              value={order}
              onChange={setOrder}
            />
          ) : null}
          <SelectMany
            label={FILTER_TEXTS.kind}
            placeholder={APP_TEXTS.any}
            options={KIND_OPTIONS}
            values={filter.kinds}
            onChange={(kinds) => setFilter({ ...filter, kinds })}
          />
          <SelectMany
            label={FILTER_TEXTS.category}
            placeholder={APP_TEXTS.anyFeminine}
            options={listedCategories(categories).map((category) => ({
              value: category.id,
              label: category.name,
              icon: CATEGORY_ICON_NAMES[categoryIconKey(category.icon)],
              tone: categoryHex(categoryColorKey(category.color), name),
            }))}
            values={filter.categoryIds}
            onChange={(categoryIds) => setFilter({ ...filter, categoryIds })}
          />
          {isShared(space) ? (
            <SelectMany
              label={FILTER_TEXTS.spender}
              placeholder={APP_TEXTS.anyFeminine}
              options={spenderOptions(space.members)}
              values={filter.spenderIds}
              onChange={(spenderIds) => setFilter({ ...filter, spenderIds })}
            />
          ) : null}
        </SheetBody>
        <SheetFooter>
          <Button
            label={FILTER_TEXTS.clear}
            onPress={clear}
            variant="quiet"
            disabled={!isFiltering(filter)}
          />
        </SheetFooter>
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    gap: SPACING[2],
  },
  search: {
    flex: 1,
    minHeight: TOUCH_MIN,
    paddingLeft: SPACING[4],
    borderWidth: BORDER_WIDTH,
    borderRadius: PILL_RADIUS,
    flexDirection: 'row',
    alignItems: 'center',
  },
  input: {
    flex: 1,
    paddingHorizontal: SPACING[2],
    paddingVertical: SPACING[2],
    fontFamily: FONTS.regular,
    fontSize: FONT_SIZE.input,
  },
  clear: {
    width: TOUCH_MIN,
    height: TOUCH_MIN,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filters: {
    minWidth: TOUCH_MIN,
    height: TOUCH_MIN,
    paddingHorizontal: SPACING[3],
    borderWidth: BORDER_WIDTH,
    borderRadius: PILL_RADIUS,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING[1],
  },
  count: {
    fontFamily: FONTS.semibold,
    fontSize: FONT_SIZE.label,
  },
});
