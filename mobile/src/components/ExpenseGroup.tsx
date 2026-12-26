import { StyleSheet } from 'react-native';
import type { ExpenseView } from '@dunari/core/api/spaces';
import type { EntryGroup } from '@dunari/core/lib/entryGroups';
import { entryDay, entryDetails } from '@dunari/core/lib/ledger';
import { formatCents } from '@dunari/core/lib/money';
import type { YearMonth } from '@dunari/core/lib/month';
import { useFilteredSpace } from '@dunari/core/sync/ledgerFilter';
import { FONT_SIZE, RADIUS, SPACING, useTheme } from '../theme/theme';
import { ExpenseRow } from './ExpenseRow';
import { Flow } from './Flow';
import { Fold } from './Fold';
import { FoldHeading } from './FoldHeading';
import { useFold } from './useFold';

interface Props {
  group: EntryGroup;
  titled: boolean;
  folded: boolean;
  onToggle: () => void;
  month: YearMonth;
  onEdit: (expense: ExpenseView) => void;
}

export function ExpenseGroup({
  group,
  titled,
  folded,
  onToggle,
  month,
  onEdit,
}: Props) {
  const { colors } = useTheme();
  const { categories, space } = useFilteredSpace();
  const open = !titled || !folded;
  const { toggle, fold } = useFold(open, onToggle);

  return (
    <>
      {titled ? (
        <FoldHeading
          title={group.label}
          aside={formatCents(group.cents)}
          open={open}
          onToggle={toggle}
          style={[styles.heading, { backgroundColor: colors.surfaceRaised }]}
          textStyle={styles.text}
        />
      ) : null}
      <Fold {...fold}>
        <Flow order={month}>
          {group.entries.map((entry, index) => (
            <ExpenseRow
              key={entry.expense.id}
              entry={entry}
              day={entryDay(entry, month)}
              caption={entryDetails(entry, categories, space, {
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
    marginBottom: SPACING[1],
    paddingHorizontal: SPACING[4],
    borderRadius: RADIUS.control,
  },
  text: {
    fontSize: FONT_SIZE.body,
  },
});
