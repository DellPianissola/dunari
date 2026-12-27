import { useState } from 'react';
import {
  categoryColorKey,
  categoryIconKey,
  listedCategories,
} from '@dunari/core/lib/categories';
import { KIND_OPTIONS } from '@dunari/core/lib/entryForms';
import {
  FILTER_TEXTS,
  filtersLabel,
  isFiltering,
  NO_FILTER,
  pickedCount,
} from '@dunari/core/lib/filters';
import { isShared, spenderOptions } from '@dunari/core/lib/ledger';
import { listedMethods } from '@dunari/core/lib/paymentMethods';
import { useLedgerFilter } from '@dunari/core/sync/ledgerFilter';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { APP_TEXTS } from '../texts';
import { categoryHex, useTheme } from '../theme/theme';
import { Button } from './Button';
import { CATEGORY_ICON_NAMES } from './categoryIcons';
import { RoundButton } from './RoundButton';
import { SelectMany } from './Select';
import { Sheet, SheetBody, SheetFooter } from './Sheet';

export function FilterButton() {
  const { name } = useTheme();
  const { categories, paymentMethods, space } = useSpace();
  const methods = listedMethods(paymentMethods);
  const { filter, setFilter } = useLedgerFilter();
  const [open, setOpen] = useState(false);
  const count = pickedCount(filter);

  return (
    <>
      <RoundButton
        label={filtersLabel(filter)}
        icon="tune-variant"
        filled={count > 0}
        count={count}
        onPress={() => setOpen(true)}
      />
      <Sheet
        visible={open}
        title={FILTER_TEXTS.filters}
        onClose={() => setOpen(false)}
      >
        <SheetBody>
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
          {methods.length > 0 ? (
            <SelectMany
              label={FILTER_TEXTS.paidWith}
              placeholder={APP_TEXTS.anyFeminine}
              options={methods.map(({ id, name: label }) => ({
                value: id,
                label,
              }))}
              values={filter.paidWithIds}
              onChange={(paidWithIds) => setFilter({ ...filter, paidWithIds })}
            />
          ) : null}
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
            onPress={() => setFilter(NO_FILTER)}
            variant="quiet"
            disabled={!isFiltering(filter)}
          />
        </SheetFooter>
      </Sheet>
    </>
  );
}
