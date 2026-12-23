import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  addRow,
  buildBulk,
  BULK_TEXTS,
  type BulkRow,
  bulkStatus,
  bulkSummary,
  emptyBulkRow,
  isBlankRow,
  isFull,
  removeRow,
} from '@dunari/core/lib/bulkEntries';
import { formatCents, parseCents } from '@dunari/core/lib/money';
import { monthLabel, type YearMonth } from '@dunari/core/lib/month';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { BORDER_WIDTH, RADIUS, SPACING, useTheme } from '../theme/theme';
import { Button } from './Button';
import { MutedLine } from './Card';
import { EntrySheet } from './EntrySheet';
import { ExpenseFields } from './ExpenseFields';
import { ListRow } from './ListRow';
import { SheetBody, SheetFooter } from './Sheet';

const FIRST_KEY = 'row-0';

interface Props {
  visible: boolean;
  month: YearMonth;
  onClose: () => void;
}

export function BulkSheet({ visible, month, onClose }: Props) {
  return (
    <EntrySheet
      visible={visible}
      title={`${BULK_TEXTS.title} · ${monthLabel(month)}`}
      targetId={null}
      onClose={onClose}
    >
      <BulkForm month={month} onClose={onClose} />
    </EntrySheet>
  );
}

function BulkForm({ month, onClose }: Omit<Props, 'visible'>) {
  const { colors } = useTheme();
  const { addExpenses } = useSpace();
  const keys = useRef(0);
  const newKey = () => `row-${(keys.current += 1)}`;
  const [rows, setRows] = useState<BulkRow[]>(() => [emptyBulkRow(FIRST_KEY)]);
  const [open, setOpen] = useState(FIRST_KEY);
  const [tried, setTried] = useState(false);
  const build = buildBulk(rows, month);
  const status = bulkStatus(build);

  const change = (key: string, patch: Partial<BulkRow>) =>
    setRows((current) =>
      current.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    );

  function add() {
    const next = addRow(rows, newKey);
    setRows(next);
    setOpen(next[next.length - 1].key);
  }

  function remove(key: string) {
    const next = removeRow(rows, key, newKey);
    setRows(next);
    setOpen(next[next.length - 1].key);
  }

  function submit() {
    if (status) {
      setTried(true);
      const wrong = rows.find((row) => build.missing[row.key]);
      if (wrong) setOpen(wrong.key);
      return;
    }
    addExpenses(build.entries);
    onClose();
  }

  return (
    <>
      <SheetBody>
        <MutedLine text={BULK_TEXTS.leadTouch} />
        {rows.map((row, index) => {
          const line = BULK_TEXTS.row(index + 1);
          const missing = tried ? build.missing[row.key] : undefined;
          if (row.key !== open) {
            return (
              <ListRow
                key={row.key}
                name={row.name.trim() || line}
                caption={missing}
                cents={parseCents(row.amount) ?? 0}
                onPress={() => setOpen(row.key)}
              />
            );
          }
          return (
            <View
              key={row.key}
              style={[styles.row, { borderColor: colors.border }]}
            >
              <ExpenseFields
                values={row}
                set={(patch) => change(row.key, patch)}
                expense={null}
              />
              {missing ? <MutedLine text={missing} /> : null}
              {rows.length > 1 || !isBlankRow(row) ? (
                <Button
                  label={BULK_TEXTS.removeRow}
                  accessibilityLabel={`${BULK_TEXTS.removeRow}, ${line}`}
                  onPress={() => remove(row.key)}
                  variant="quiet"
                  icon="trash-can-outline"
                />
              ) : null}
            </View>
          );
        })}
        <Button
          label={BULK_TEXTS.addRow}
          onPress={add}
          disabled={isFull(rows)}
          variant="quiet"
          icon="plus"
        />
        {isFull(rows) ? <MutedLine text={BULK_TEXTS.full} /> : null}
      </SheetBody>
      <SheetFooter>
        <MutedLine
          text={`${bulkSummary(build.filled)} · ${formatCents(build.totalCents)}`}
        />
        <Button
          label={
            tried && status
              ? status
              : `${BULK_TEXTS.save} ${bulkSummary(build.filled)}`
          }
          onPress={submit}
          disabled={build.filled === 0}
        />
      </SheetFooter>
    </>
  );
}

const styles = StyleSheet.create({
  row: {
    gap: SPACING[4],
    padding: SPACING[4],
    borderWidth: BORDER_WIDTH,
    borderRadius: RADIUS.control,
  },
});
