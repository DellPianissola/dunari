import { addMonths, monthLabel, type YearMonth } from '@dunari/core/lib/month';
import { SCREEN_TEXTS } from '@dunari/core/lib/screens';
import { PeriodNavigator } from './PeriodNavigator';

interface Props {
  month: YearMonth;
  onChange: (month: YearMonth) => void;
}

export function MonthNavigator({ month, onChange }: Props) {
  return (
    <PeriodNavigator
      label={monthLabel(month)}
      order={month}
      previousLabel={SCREEN_TEXTS.previousMonth}
      nextLabel={SCREEN_TEXTS.nextMonth}
      onPrevious={() => onChange(addMonths(month, -1))}
      onNext={() => onChange(addMonths(month, 1))}
    />
  );
}
