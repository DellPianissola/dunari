import type { YearRow } from '@dunari/core/lib/ledger';
import { SCREEN_TEXTS } from '@dunari/core/lib/screens';
import { useTheme } from '../../theme/theme';
import { MonthBars } from './MonthBars';

export function YearBars({ rows }: { rows: YearRow[] }) {
  const { colors } = useTheme();

  return (
    <MonthBars
      title={SCREEN_TEXTS.monthByMonth}
      series={[
        { label: SCREEN_TEXTS.incomes, color: colors.positive },
        { label: SCREEN_TEXTS.expenses, color: colors.accent },
      ]}
      rows={rows.map((row) => ({
        month: row.month,
        cents: [row.incomeCents, row.expenseCents],
      }))}
    />
  );
}
