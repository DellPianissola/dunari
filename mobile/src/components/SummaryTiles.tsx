import type { MonthSummary } from '@dunari/core/lib/ledger';
import { SCREEN_TEXTS } from '@dunari/core/lib/screens';
import { useTheme } from '../theme/theme';
import { balanceColor, StatTile, TileRow, TileStack } from './StatTile';

interface Props {
  summary: MonthSummary;
  balanceLabel: string;
  after?: { label: string; cents: number };
}

export function SummaryTiles({ summary, balanceLabel, after }: Props) {
  const { colors } = useTheme();

  return (
    <TileStack>
      <TileRow>
        <StatTile
          label={SCREEN_TEXTS.incomes}
          cents={summary.incomeCents}
          color={colors.positive}
          icon="arrow-bottom-left"
        />
        <StatTile
          label={SCREEN_TEXTS.expenses}
          cents={summary.expenseCents}
          color={colors.accent}
          icon="arrow-top-right"
        />
      </TileRow>
      <TileRow>
        <StatTile
          label={balanceLabel}
          cents={summary.balanceCents}
          color={balanceColor(summary.balanceCents, colors)}
          icon="scale-balance"
        />
      </TileRow>
      {after ? (
        <TileRow>
          <StatTile
            label={after.label}
            cents={after.cents}
            color={balanceColor(after.cents, colors)}
            icon="target"
          />
        </TileRow>
      ) : null}
    </TileStack>
  );
}
