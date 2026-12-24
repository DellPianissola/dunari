import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { GoalView } from '@dunari/contracts/ledger';
import { ENTRY_TEXTS } from '@dunari/core/lib/entryForms';
import {
  GOAL_TEXTS,
  type GoalRow as GoalRowData,
  doneChange,
  goalRule,
} from '@dunari/core/lib/goals';
import { formatAmount, formatCents } from '@dunari/core/lib/money';
import type { YearMonth } from '@dunari/core/lib/month';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { FONT_SIZE, FONTS, SPACING, useTheme } from '../theme/theme';
import { Button } from './Button';
import { ListRow } from './ListRow';
import { Meter } from './Meter';
import { TextField } from './TextField';

interface Props {
  row: GoalRowData;
  month: YearMonth;
  onEdit: (goal: GoalView) => void;
}

function DoneField({ row, month }: Omit<Props, 'onEdit'>) {
  const { setGoalDone } = useSpace();
  const saved = row.doneCents > 0 ? formatAmount(row.doneCents) : '';
  const [text, setText] = useState(saved);
  const [shown, setShown] = useState(saved);
  const [typing, setTyping] = useState(false);
  if (saved !== shown && !typing) {
    setShown(saved);
    setText(saved);
  }
  const sent = useRef(row.doneCents);
  const commit = useRef(() => {});

  useEffect(() => {
    sent.current = row.doneCents;
  }, [row.doneCents]);
  useEffect(() => {
    commit.current = () => {
      const change = doneChange(text, sent.current);
      if (!change) return;
      if ('invalid' in change) {
        setText(saved);
        return;
      }
      sent.current = change.cents;
      setGoalDone(row.goal.id, month, change.cents);
    };
  });
  useEffect(() => () => commit.current(), []);

  return (
    <TextField
      label={GOAL_TEXTS.doneLabel}
      accessibilityLabel={`${GOAL_TEXTS.doneLabel}: ${row.goal.name}`}
      prefix={ENTRY_TEXTS.currency}
      placeholder={ENTRY_TEXTS.amountPlaceholder}
      keyboardType="decimal-pad"
      value={text}
      onChangeText={(next) => {
        setTyping(true);
        setText(next);
      }}
      onEndEditing={() => {
        setTyping(false);
        commit.current();
      }}
    />
  );
}

export function GoalRow({ row, month, onEdit }: Props) {
  const { colors } = useTheme();
  const { setGoalDone } = useSpace();
  const { goal } = row;

  return (
    <View style={styles.goal}>
      <ListRow
        name={goal.name}
        caption={goalRule(goal)}
        cents={row.targetCents}
        onPress={() => onEdit(goal)}
      />
      <Meter
        label={goal.name}
        percent={row.percent}
        color={row.met ? colors.positive : colors.accent}
      />
      <DoneField key={month} row={row} month={month} />
      <View style={styles.foot}>
        <Text
          style={[
            styles.state,
            { color: row.met ? colors.positive : colors.muted },
          ]}
        >
          {row.met
            ? GOAL_TEXTS.met
            : `${GOAL_TEXTS.remaining} ${formatCents(row.remainingCents)}`}
        </Text>
        {!row.met && row.targetCents > 0 ? (
          <Button
            label={GOAL_TEXTS.markDone}
            accessibilityLabel={`${GOAL_TEXTS.markDone}: ${goal.name}`}
            onPress={() => setGoalDone(goal.id, month, row.targetCents)}
            variant="quiet"
            icon="check"
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  goal: {
    gap: SPACING[3],
  },
  foot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING[3],
  },
  state: {
    flex: 1,
    fontFamily: FONTS.medium,
    fontSize: FONT_SIZE.small,
  },
});
