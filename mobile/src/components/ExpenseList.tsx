import type { ExpenseView } from '@dunari/core/api/spaces';
import { StyleSheet, Text, View } from 'react-native';
import { type EntryGroup, entryGroups } from '@dunari/core/lib/entryGroups';
import { entryCaption, monthSummary } from '@dunari/core/lib/ledger';
import { formatCents } from '@dunari/core/lib/money';
import { emptyText } from '@dunari/core/lib/filters';
import { shortDate, type YearMonth } from '@dunari/core/lib/month';
import { SCREEN_TEXTS } from '@dunari/core/lib/screens';
import {
  useFilteredSpace,
  useLedgerFilter,
} from '@dunari/core/sync/ledgerFilter';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { FONT_SIZE, FONTS, RADIUS, SPACING, useTheme } from '../theme/theme';
import { Card, MutedLine } from './Card';
import { ExpenseRow } from './ExpenseRow';
import { Rows } from './Rows';

interface Props {
  month: YearMonth;
  onEdit: (expense: ExpenseView) => void;
}

function GroupHeading({ group }: { group: EntryGroup }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.group, { backgroundColor: colors.surfaceRaised }]}>
      <Text
        accessibilityRole="header"
        style={[styles.label, { color: colors.text }]}
      >
        {group.label}
      </Text>
      <Text style={[styles.cents, { color: colors.text }]}>
        {formatCents(group.cents)}
      </Text>
    </View>
  );
}

export function ExpenseList({ month, onEdit }: Props) {
  const { expenses, incomes, categories, filtering } = useFilteredSpace();
  const { order } = useLedgerFilter();
  const { expenses: all } = useSpace();
  const groups = entryGroups({
    shown: expenses,
    all,
    month,
    order,
    categories,
  });
  const { expenseCents } = monthSummary(expenses, incomes, month);

  return (
    <Card title={SCREEN_TEXTS.expenses} asideCents={expenseCents}>
      <Rows
        order={month}
        empty={<MutedLine text={emptyText('expenses', filtering)} />}
      >
        {groups.flatMap((group) => [
          groups.length > 1 ? (
            <GroupHeading key={group.kind} group={group} />
          ) : null,
          ...group.entries.map((entry) => {
            const { day } = entry.expense;
            return (
              <ExpenseRow
                key={entry.expense.id}
                entry={entry}
                caption={
                  day === null
                    ? entryCaption(entry)
                    : `${entryCaption(entry)} · ${shortDate(month, day)}`
                }
                onEdit={onEdit}
              />
            );
          }),
        ])}
      </Rows>
    </Card>
  );
}

const styles = StyleSheet.create({
  group: {
    marginTop: SPACING[3],
    marginBottom: SPACING[1],
    paddingHorizontal: SPACING[4],
    paddingVertical: SPACING[2],
    borderRadius: RADIUS.control,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING[3],
  },
  label: {
    flexShrink: 1,
    fontFamily: FONTS.semibold,
    fontSize: FONT_SIZE.body,
  },
  cents: {
    fontFamily: FONTS.semibold,
    fontSize: FONT_SIZE.body,
    fontVariant: ['tabular-nums'],
  },
});
