import { StyleSheet, Text, View } from 'react-native';
import type { CategoryView } from '@dunari/core/api/spaces';
import { categoryColorKey } from '@dunari/core/lib/categories';
import {
  byCategory,
  inPlace,
  monthEntries,
  monthSummary,
} from '@dunari/core/lib/ledger';
import type { YearMonth } from '@dunari/core/lib/month';
import { SCREEN_TEXTS } from '@dunari/core/lib/screens';
import { useFilteredSpace } from '@dunari/core/sync/ledgerFilter';
import { categoryHex, FONT_SIZE, FONTS, useTheme } from '../theme/theme';
import { Card, MutedLine } from './Card';
import { Cents } from './Cents';
import { Donut } from './charts/Donut';
import { ShareRow } from './ShareRow';

export function CategoryBreakdown({ month }: { month: YearMonth }) {
  const { name, colors } = useTheme();
  const { expenses, incomes, categories } = useFilteredSpace();
  const shares = byCategory(monthEntries(expenses, month), categories);
  const colorOf = (category: CategoryView) =>
    categoryHex(categoryColorKey(category.color), name);
  // Fixed order, empty ones included: sorted by size, slices would jump.
  const segments = inPlace(
    [...categories].sort((a, b) => a.position - b.position),
    shares,
  ).map(({ item, cents }) => ({
    key: item.id,
    color: colorOf(item),
    weight: cents,
  }));
  const { expenseCents } = monthSummary(expenses, incomes, month);

  return (
    <Card title={SCREEN_TEXTS.byCategory}>
      <Donut label={SCREEN_TEXTS.byCategory} segments={segments}>
        <Cents
          value={expenseCents}
          numberOfLines={1}
          adjustsFontSizeToFit
          style={[styles.total, { color: colors.text }]}
        />
        <Text style={[styles.caption, { color: colors.muted }]}>
          {SCREEN_TEXTS.inMonth}
        </Text>
      </Donut>
      {shares.length === 0 ? (
        <MutedLine text={SCREEN_TEXTS.noExpenses} />
      ) : (
        <View>
          {shares.map((share) => (
            <ShareRow
              key={share.item.id}
              color={colorOf(share.item)}
              name={share.item.name}
              cents={share.cents}
              percent={share.percent}
            />
          ))}
        </View>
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
