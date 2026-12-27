import { useId } from 'react';
import { CloseButton, Popover, TextInput } from '@mantine/core';
import { IconAdjustmentsHorizontal, IconSearch } from '@tabler/icons-react';
import { listedCategories } from '@dunari/core/lib/categories';
import { KIND_OPTIONS, NAME_MAX_LENGTH } from '@dunari/core/lib/entryForms';
import {
  FILTER_TEXTS,
  isFiltering,
  type LedgerFilter,
  NO_FILTER,
  pickedCount,
} from '@dunari/core/lib/filters';
import { toggled } from '@dunari/core/lib/lists';
import { isShared, spenderOptions } from '@dunari/core/lib/ledger';
import { listedMethods } from '@dunari/core/lib/paymentMethods';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { slot } from '../motion/slotMotion';
import { ICON_SIZE, POP_FROM_RIGHT } from '../theme';
import { CategoryIcon, colorOf } from './CategoryIcon';
import { Choice, type ChoiceOption } from './EntryFormParts';
import { methodChoices } from './PaymentMethodsModal';

interface GroupProps<T extends string> {
  legend: string;
  options: (ChoiceOption & { value: T })[];
  picked: T[];
  onPick(picked: T[]): void;
}

function FilterGroup<T extends string>({
  legend,
  options,
  picked,
  onPick,
}: GroupProps<T>) {
  const name = useId();
  return (
    <fieldset>
      <legend>{legend}</legend>
      <div className="dunari-choices">
        {options.map((option) => (
          <Choice
            key={option.value}
            type="checkbox"
            name={name}
            option={option}
            checked={picked.includes(option.value)}
            onChange={() => onPick(toggled(picked, option.value))}
          />
        ))}
      </div>
    </fieldset>
  );
}

interface Props {
  filter: LedgerFilter;
  onFilter(filter: LedgerFilter): void;
}

export function FilterBar({ filter, onFilter }: Props) {
  const { categories, paymentMethods, space } = useSpace();
  const methods = listedMethods(paymentMethods);
  const set = (patch: Partial<LedgerFilter>) =>
    onFilter({ ...filter, ...patch });
  const picked = pickedCount(filter);

  return (
    <div
      role="search"
      aria-label={FILTER_TEXTS.filters}
      className="dunari-filters"
    >
      <TextInput
        className="dunari-filter-search"
        wrapperProps={slot('search')}
        aria-label={FILTER_TEXTS.search}
        placeholder={FILTER_TEXTS.searchHint}
        size="md"
        maxLength={NAME_MAX_LENGTH}
        leftSection={<IconSearch aria-hidden size={ICON_SIZE.md} />}
        rightSection={
          filter.name && (
            <CloseButton
              aria-label={FILTER_TEXTS.clearSearch}
              onClick={() => set({ name: '' })}
            />
          )
        }
        value={filter.name}
        onChange={(event) => set({ name: event.currentTarget.value })}
      />
      <Popover
        position="bottom-end"
        transitionProps={POP_FROM_RIGHT}
        trapFocus
        returnFocus
      >
        <Popover.Target>
          <button
            type="button"
            className="dunari-filter"
            {...slot('filters')}
            data-active={picked > 0 || undefined}
          >
            <IconAdjustmentsHorizontal aria-hidden size={ICON_SIZE.md} />
            {FILTER_TEXTS.filters}
            {picked > 0 && (
              <span key={picked} className="dunari-filter-count">
                {picked}
              </span>
            )}
          </button>
        </Popover.Target>
        <Popover.Dropdown>
          <div className="dunari-form dunari-filter-panel">
            <FilterGroup
              legend={FILTER_TEXTS.kind}
              options={KIND_OPTIONS}
              picked={filter.kinds}
              onPick={(kinds) => set({ kinds })}
            />
            <FilterGroup
              legend={FILTER_TEXTS.category}
              options={listedCategories(categories).map((category) => ({
                value: category.id,
                label: category.name,
                tone: colorOf(category),
                icon: <CategoryIcon category={category} size={ICON_SIZE.sm} />,
              }))}
              picked={filter.categoryIds}
              onPick={(categoryIds) => set({ categoryIds })}
            />
            {methods.length > 0 && (
              <FilterGroup
                legend={FILTER_TEXTS.paidWith}
                options={methodChoices(methods)}
                picked={filter.paidWithIds}
                onPick={(paidWithIds) => set({ paidWithIds })}
              />
            )}
            {isShared(space) && (
              <FilterGroup
                legend={FILTER_TEXTS.spender}
                options={spenderOptions(space.members)}
                picked={filter.spenderIds}
                onPick={(spenderIds) => set({ spenderIds })}
              />
            )}
            <button
              type="button"
              className="dunari-link"
              disabled={!isFiltering(filter)}
              onClick={() => onFilter(NO_FILTER)}
            >
              {FILTER_TEXTS.clear}
            </button>
          </div>
        </Popover.Dropdown>
      </Popover>
    </div>
  );
}
