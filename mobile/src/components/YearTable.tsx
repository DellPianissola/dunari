import { StyleSheet, Text, View } from 'react-native';
import type { YearRow } from '@dunari/core/lib/ledger';
import { shortMonth } from '@dunari/core/lib/month';
import { SCREEN_TEXTS } from '@dunari/core/lib/screens';
import { FONT_SIZE, FONTS, SPACING, TOUCH_MIN, useTheme } from '../theme/theme';
import { balanceColor } from './StatTile';
import { useMoney } from '@dunari/core/sync/hiddenValues';

export function YearTable({ rows }: { rows: YearRow[] }) {
  const money = useMoney();
  const { colors } = useTheme();
  const headings = [
    SCREEN_TEXTS.incomes,
    SCREEN_TEXTS.expenses,
    SCREEN_TEXTS.balance,
  ];

  return (
    <View>
      <View style={styles.row}>
        <Text style={[styles.month, styles.heading, { color: colors.muted }]}>
          {SCREEN_TEXTS.month}
        </Text>
        {headings.map((heading) => (
          <Text
            key={heading}
            numberOfLines={1}
            style={[styles.cell, styles.heading, { color: colors.muted }]}
          >
            {heading}
          </Text>
        ))}
      </View>
      {rows.map((row) => (
        <View
          key={row.month}
          style={[styles.row, styles.line, { borderColor: colors.border }]}
        >
          <Text style={[styles.month, { color: colors.text }]}>
            {shortMonth(row.month)}
          </Text>
          {[
            { cents: row.incomeCents, color: colors.text },
            { cents: row.expenseCents, color: colors.text },
            {
              cents: row.balanceCents,
              color: balanceColor(row.balanceCents, colors),
            },
          ].map((cell, index) => (
            <Text
              key={index}
              numberOfLines={1}
              adjustsFontSizeToFit
              style={[styles.cell, { color: cell.color }]}
            >
              {money(cell.cents)}
            </Text>
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING[1],
    paddingVertical: SPACING[3],
  },
  line: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  heading: {
    fontFamily: FONTS.medium,
    fontSize: FONT_SIZE.caption,
  },
  month: {
    width: TOUCH_MIN,
    fontFamily: FONTS.semibold,
    fontSize: FONT_SIZE.small,
  },
  cell: {
    flex: 1,
    textAlign: 'right',
    fontFamily: FONTS.medium,
    fontSize: FONT_SIZE.small,
    fontVariant: ['tabular-nums'],
  },
});
