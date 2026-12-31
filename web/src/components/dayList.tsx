import type { ExpenseKind } from '@dunari/contracts/ledger';
import type {
  ComboboxLikeRenderOptionInput,
  ComboboxItem,
} from '@mantine/core';
import {
  dayOptions,
  pickedDay,
  TODAY_OPTION,
  todayOption,
} from '@dunari/core/lib/entryForms';
import type { YearMonth } from '@dunari/core/lib/month';

export function dayList(
  month: YearMonth,
  kind: ExpenseKind,
  picked: string,
  onPick: (day: string) => void,
) {
  const now = new Date();
  const today = todayOption(month, now);
  return {
    data: [...dayOptions(month, kind, picked), ...(today ? [today] : [])],
    renderOption: ({ option }: ComboboxLikeRenderOptionInput<ComboboxItem>) => (
      <span data-today={option.value === TODAY_OPTION ? '' : undefined}>
        {option.label}
      </span>
    ),
    value: picked.trim() || null,
    onChange: (day: string | null) => onPick(pickedDay(day ?? '', now)),
  };
}
