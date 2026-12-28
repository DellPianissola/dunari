import { StyleSheet, View } from 'react-native';
import {
  BULK_TEXTS,
  type BulkRow,
  SIDE_OPTIONS,
} from '@dunari/core/lib/bulkEntries';
import type { ExpenseFormValues } from '@dunari/core/lib/entryForms';
import { formatCents, parseCents } from '@dunari/core/lib/money';
import type { CreateKind } from '@dunari/core/lib/quickCreate';
import { BORDER_WIDTH, RADIUS, SPACING, useTheme } from '../theme/theme';
import { Button } from './Button';
import { MutedLine } from './Card';
import { Choice } from './Choice';
import { ExpenseFields } from './ExpenseFields';
import { Fold } from './Fold';
import { FoldHeading } from './FoldHeading';
import { IncomeFields } from './IncomeFields';

interface Props {
  row: BulkRow;
  line: string;
  missing: string | undefined;
  alone: boolean;
  opened: boolean;
  mounted: boolean;
  autoFocus: boolean;
  onToggle: () => void;
  onChange: (patch: Partial<BulkRow>) => void;
  onCreate: (
    kind: CreateKind,
    patch: (id: string) => Partial<ExpenseFormValues>,
  ) => void;
  onRemove: () => void;
}

export function BulkLine({
  row,
  line,
  missing,
  alone,
  opened,
  mounted,
  autoFocus,
  onToggle,
  onChange,
  onCreate,
  onRemove,
}: Props) {
  const { colors } = useTheme();
  const income = row.side === 'income';
  const title = row.name.trim() || line;
  const amount = formatCents(parseCents(row.amount) ?? 0);
  const side = SIDE_OPTIONS.find(({ value }) => value === row.side)?.label;

  return (
    <View style={[styles.line, { borderColor: colors.border }]}>
      {alone ? null : (
        <FoldHeading
          title={title}
          label={[title, side, amount].join(', ')}
          aside={opened ? undefined : amount}
          asideColor={income ? colors.positive : undefined}
          open={opened}
          onToggle={onToggle}
        />
      )}
      {missing && !opened ? <MutedLine text={missing} /> : null}
      <Fold open={opened}>
        {mounted ? (
          <View style={styles.fields}>
            <Choice
              label={BULK_TEXTS.side}
              options={SIDE_OPTIONS}
              value={row.side}
              onChange={(picked) => onChange({ side: picked })}
            />
            {income ? (
              <IncomeFields
                values={{ ...row, memberId: row.spentBy }}
                set={({ memberId, ...patch }) =>
                  onChange(
                    memberId === undefined
                      ? patch
                      : { ...patch, spentBy: memberId },
                  )
                }
                autoFocus={autoFocus}
              />
            ) : (
              <ExpenseFields
                values={row}
                set={onChange}
                expense={null}
                autoFocus={autoFocus}
                onCreate={onCreate}
              />
            )}
            {missing ? <MutedLine text={missing} /> : null}
            {alone ? null : (
              <Button
                label={BULK_TEXTS.removeRow}
                accessibilityLabel={`${BULK_TEXTS.removeRow}, ${line}`}
                onPress={onRemove}
                variant="quiet"
                icon="trash-can-outline"
              />
            )}
          </View>
        ) : null}
      </Fold>
    </View>
  );
}

const styles = StyleSheet.create({
  line: {
    paddingHorizontal: SPACING[4],
    borderWidth: BORDER_WIDTH,
    borderRadius: RADIUS.control,
  },
  fields: {
    gap: SPACING[4],
    paddingVertical: SPACING[4],
  },
});
