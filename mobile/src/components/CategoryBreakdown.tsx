import { StyleSheet, Text, View } from 'react-native';
import { categoryColorKey } from '@dunari/core/lib/categories';
import {
  byCategory,
  monthEntries,
  monthSummary,
} from '@dunari/core/lib/ledger';
import { formatCents } from '@dunari/core/lib/money';
import type { YearMonth } from '@dunari/core/lib/month';
import { SCREEN_TEXTS } from '@dunari/core/lib/screens';
import { useFilteredSpace } from '@dunari/core/sync/ledgerFilter';
import { categoryHex, FONT_SIZE, FONTS, useTheme } from '../theme/theme';
import { Card, MutedLine } from './Card';
import { Donut } from './charts/Donut';
import { ShareRow } from './ShareRow';

export function CategoryBreakdown({ month }: { month: YearMonth }) {
  const { name, colors } = useTheme();
  const { expenses, incomes, categories } = useFilteredSpace();
  const shares = byCategory(monthEntries(expenses, month), categories).map(
    (share) => ({
      ...share,
      color: categoryHex(categoryColorKey(share.item.color), name),
    }),
  );
  const { expenseCents } = monthSummary(expenses, incomes, month);

  return (
    <Card title={SCREEN_TEXTS.byCategory}>
      {shares.length === 0 ? (
        <MutedLine text={SCREEN_TEXTS.noExpenses} />
      ) : (
        <>
          <Donut
            label={SCREEN_TEXTS.byCategory}
            segments={shares.map((share) => ({
              key: share.item.id,
              color: share.color,
              weight: share.cents,
            }))}
          >
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              style={[styles.total, { color: colors.text }]}
            >
              {formatCents(expenseCents)}
            </Text>
            <Text style={[styles.caption, { color: colors.muted }]}>
              {SCREEN_TEXTS.inMonth}
            </Text>
          </Donut>
          <View>
            {shares.map((share) => (
              <ShareRow
                key={share.item.id}
                color={share.color}
                name={share.item.name}
                cents={share.cents}
                percent={share.percent}
              />
            ))}
          </View>
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  total: {
    fontFamily: FONTS.bold,
    fontSize: FONT_SIZE.input,
    fontVariant: ['tabular-nums'],
  },
  caption: {
    fontFamily: FONTS.regular,
    fontSize: FONT_SIZE.small,
  },
});
