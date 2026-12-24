import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { ObjectiveView } from '@dunari/contracts/ledger';
import { formatCents } from '@dunari/core/lib/money';
import { monthLabel, type YearMonth } from '@dunari/core/lib/month';
import {
  buildDeposit,
  OBJECTIVE_TEXTS,
  objectiveRows,
} from '@dunari/core/lib/objectives';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { useSettle } from '../motion';
import { FONT_SIZE, FONTS, SPACING, useTheme } from '../theme/theme';
import { Button } from './Button';
import { AmountField, EntryForm, EntrySheet } from './EntrySheet';
import { FieldLabel } from './FieldLabel';

const LABELS = { save: OBJECTIVE_TEXTS.saveDeposit };

interface Props {
  visible: boolean;
  objective: ObjectiveView | null;
  month: YearMonth;
  onClose: () => void;
}

export function DepositSheet({ visible, objective, month, onClose }: Props) {
  return (
    <EntrySheet
      visible={visible}
      title={`${OBJECTIVE_TEXTS.deposits} · ${objective?.name ?? ''}`}
      targetId={objective?.id ?? null}
      onClose={onClose}
    >
      {objective ? (
        <DepositForm objective={objective} month={month} onClose={onClose} />
      ) : null}
    </EntrySheet>
  );
}

function DepositForm({
  objective,
  month,
  onClose,
}: {
  objective: ObjectiveView;
  month: YearMonth;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const { deposits, addDeposit, removeDeposit } = useSpace();
  const [amount, setAmount] = useState('');
  const [confirming, setConfirming] = useState<string | null>(null);
  const [row] = objectiveRows([objective], deposits);
  const settle = useSettle();

  return (
    <EntryForm
      built={buildDeposit(amount, objective.id, month)}
      labels={LABELS}
      onSave={addDeposit}
      onClose={onClose}
    >
      <AmountField
        label={`${OBJECTIVE_TEXTS.depositMonth} ${monthLabel(month)}`}
        value={amount}
        onChangeText={setAmount}
      />
      {row.deposits.length > 0 ? (
        <FieldLabel heading text={OBJECTIVE_TEXTS.deposits} />
      ) : null}
      {row.deposits.map((deposit) => {
        const text = `${monthLabel(deposit.month)} · ${formatCents(deposit.amountCents)}`;
        const sure = confirming === deposit.id;
        const label = sure
          ? OBJECTIVE_TEXTS.confirmRemove
          : OBJECTIVE_TEXTS.removeDeposit;
        return (
          <View key={deposit.id} style={styles.row}>
            <Text style={[styles.text, { color: colors.text }]}>{text}</Text>
            <Button
              label={label}
              accessibilityLabel={`${label}: ${text}`}
              onPress={() => {
                settle();
                if (sure) removeDeposit(deposit.id);
                else setConfirming(deposit.id);
              }}
              variant={sure ? 'danger' : 'quiet'}
              icon="trash-can-outline"
            />
          </View>
        );
      })}
    </EntryForm>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING[3],
  },
  text: {
    flex: 1,
    fontFamily: FONTS.medium,
    fontSize: FONT_SIZE.body,
    fontVariant: ['tabular-nums'],
  },
});
