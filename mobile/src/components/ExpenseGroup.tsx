import { StyleSheet } from 'react-native';
import type { ExpenseView } from '@dunari/core/api/spaces';
import type { EntryGroup } from '@dunari/core/lib/entryGroups';
import { entryDay, entryDetails } from '@dunari/core/lib/ledger';
import type { YearMonth } from '@dunari/core/lib/month';
import { useFilteredSpace } from '@dunari/core/sync/ledgerFilter';
import { BORDER_WIDTH, FONT_SIZE, SPACING, useTheme } from '../theme/theme';
import { ExpenseRow } from './ExpenseRow';
import { Flow } from './Flow';
import { Fold } from './Fold';
import { FoldHeading } from './FoldHeading';
import { useMoney } from '@dunari/core/sync/hiddenValues';

interface Props {
  group: EntryGroup;
  titled: boolean;
  first: boolean;
  folded: boolean;
  onToggle: () => void;
  month: YearMonth;
  onEdit: (expense: ExpenseView) => void;
}

export function ExpenseGroup({
  group,
  titled,
  first,
  folded,
  onToggle,
  month,
  onEdit,
}: Props) {
  const money = useMoney();
  const { colors } = useTheme();
  const filtered = useFilteredSpace();
  const { space } = filtered;
  const open = !titled || !folded;

  return (
    <>
      {titled ? (
        <FoldHeading
          title={group.label}
          titleColor={colors.muted}
          aside={money(group.cents)}
          asideColor={colors.accent}
          open={open}
          onToggle={onToggle}
          style={[
            styles.heading,
            first ? null : [styles.apart, { borderTopColor: colors.border }],
          ]}
          textStyle={styles.text}
        />
      ) : null}
      <Fold open={open}>
        <Flow order={month}>
          {group.entries.map((entry, index) => (
            <ExpenseRow
              key={entry.expense.id}
              entry={entry}
              day={entryDay(entry, month)}
              caption={entryDetails(entry, filtered, space, {
                grouped: titled,
              })}
              divided={index > 0}
              onEdit={onEdit}
            />
          ))}
        </Flow>
      </Fold>
    </>
  );
}

const styles = StyleSheet.create({
  heading: {
    marginTop: SPACING[3],
  },
  apart: {
    marginTop: SPACING[5],
    paddingTop: SPACING[4],
    borderTopWidth: BORDER_WIDTH,
  },
  text: {
    fontSize: FONT_SIZE.body,
  },
});
