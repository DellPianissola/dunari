import { useEffect, useState } from 'react';
import { CONFIRM_WINDOW_MS } from '@dunari/core/constants';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  BULK_TEXTS,
  type BulkRow,
  SIDE_OPTIONS,
} from '@dunari/core/lib/bulkEntries';
import {
  ENTRY_TEXTS,
  type ExpenseFormValues,
} from '@dunari/core/lib/entryForms';
import { parseCents } from '@dunari/core/lib/money';
import { monthLabel, shortMonth, type YearMonth } from '@dunari/core/lib/month';
import type { CreateKind } from '@dunari/core/lib/quickCreate';
import { useMoney } from '@dunari/core/sync/hiddenValues';
import {
  BORDER_WIDTH,
  FONT_SIZE,
  FONTS,
  ICON_SIZE,
  OPACITY,
  RADIUS,
  SPACING,
  TOUCH_MIN,
  useTheme,
} from '../theme/theme';
import { Icon } from './Icon';
import { MutedLine } from './Card';
import { Choice } from './Choice';
import { ExpenseFields } from './ExpenseFields';
import { Fold } from './Fold';
import { FoldHeading } from './FoldHeading';
import { IncomeFields } from './IncomeFields';

interface Props {
  row: BulkRow;
  month: YearMonth;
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
  month,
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
  const money = useMoney();
  const [confirming, setConfirming] = useState(false);
  useEffect(() => {
    if (!confirming) return;
    const late = setTimeout(() => setConfirming(false), CONFIRM_WINDOW_MS);
    return () => clearTimeout(late);
  }, [confirming]);
  const income = row.side === 'income';
  const own = row.month ?? month;
  const away = own !== month;
  const title = row.name.trim() || line;
  const amount = money(parseCents(row.amount) ?? 0);
  const side = SIDE_OPTIONS.find(({ value }) => value === row.side)?.label;

  return (
    <View style={[styles.line, { borderColor: colors.border }]}>
      {alone ? null : (
        <FoldHeading
          title={title}
          label={[title, side, amount, ...(away ? [monthLabel(own)] : [])].join(
            ', ',
          )}
          extra={
            away ? (
              <Text style={[styles.month, { color: colors.muted }]}>
                {shortMonth(own)}
              </Text>
            ) : null
          }
          aside={
            confirming ? BULK_TEXTS.confirmShort : opened ? undefined : amount
          }
          asideColor={
            confirming ? colors.negative : income ? colors.positive : undefined
          }
          open={opened}
          onToggle={() => {
            setConfirming(false);
            onToggle();
          }}
          action={
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${confirming ? ENTRY_TEXTS.confirmRemove : BULK_TEXTS.removeRow}, ${line}`}
              onPress={confirming ? onRemove : () => setConfirming(true)}
              hitSlop={(TOUCH_MIN - ICON_SIZE.lg) / 2}
              style={({ pressed }) => ({
                opacity: pressed ? OPACITY.pressedRow : 1,
              })}
            >
              <Icon
                name="trash-can-outline"
                size={ICON_SIZE.lg}
                color={confirming ? colors.negative : colors.muted}
              />
            </Pressable>
          }
        />
      )}
      {missing && !opened ? <MutedLine text={missing} /> : null}
      <Fold open={opened}>
        {mounted ? (
          <View style={styles.fields}>
            {alone && away ? <MutedLine text={monthLabel(own)} /> : null}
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
                month={own}
                set={onChange}
                expense={null}
                autoFocus={autoFocus}
                onCreate={onCreate}
              />
            )}
            {missing ? <MutedLine text={missing} /> : null}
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
  month: {
    marginLeft: SPACING[2],
    fontFamily: FONTS.medium,
    fontSize: FONT_SIZE.small,
  },
  fields: {
    gap: SPACING[4],
    paddingVertical: SPACING[4],
  },
});
