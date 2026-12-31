import { use, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { GoalView } from '@dunari/contracts/ledger';
import { ENTRY_TEXTS } from '@dunari/core/lib/entryForms';
import {
  GOAL_TEXTS,
  type GoalRow as GoalRowData,
  doneChange,
  goalCaption,
} from '@dunari/core/lib/goals';
import { formatAmount } from '@dunari/core/lib/money';
import type { YearMonth } from '@dunari/core/lib/month';
import { useHiddenValues } from '@dunari/core/sync/hiddenValues';
import { useMoney } from '../useMoney';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { Offstage } from '../motion';
import {
  ICON_SIZE,
  OPACITY,
  RADIUS,
  SPACING,
  TOUCH_MIN,
  useTheme,
} from '../theme/theme';
import { Icon } from './Icon';
import { ProgressItem } from './ProgressItem';
import { TextField } from './TextField';

interface Props {
  row: GoalRowData;
  month: YearMonth;
  onEdit: (goal: GoalView) => void;
}

function DoneField({ row, month }: Omit<Props, 'onEdit'>) {
  const { setGoalDone } = useSpace();
  const offstage = use(Offstage);
  const hidden = useHiddenValues();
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
  useEffect(() => {
    if (offstage) commit.current();
  }, [offstage]);
  useEffect(() => () => commit.current(), []);

  return (
    <TextField
      bare
      label={`${GOAL_TEXTS.doneLabel}: ${row.goal.name}`}
      prefix={`${GOAL_TEXTS.done} ${ENTRY_TEXTS.currency}`}
      placeholder={ENTRY_TEXTS.amountPlaceholder}
      keyboardType="decimal-pad"
      secureTextEntry={hidden}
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
  const money = useMoney();

  return (
    <ProgressItem
      name={goal.name}
      caption={goalCaption(goal, money)}
      cents={row.targetCents}
      percent={row.percent}
      finished={row.met ? GOAL_TEXTS.met : null}
      start={`${row.percent}%`}
      onPress={() => onEdit(goal)}
    >
      <View style={styles.done}>
        <View style={styles.field}>
          <DoneField key={month} row={row} month={month} />
        </View>
        {!row.met && row.targetCents > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${GOAL_TEXTS.markDone}: ${goal.name}`}
            onPress={() => setGoalDone(goal.id, month, row.targetCents)}
            style={({ pressed }) => [
              styles.check,
              {
                backgroundColor: colors.accent,
                opacity: pressed ? OPACITY.pressed : 1,
              },
            ]}
          >
            <Icon name="check" size={ICON_SIZE.xl} color={colors.onAccent} />
          </Pressable>
        ) : null}
      </View>
    </ProgressItem>
  );
}

const CHECK = TOUCH_MIN + SPACING[0];

const styles = StyleSheet.create({
  done: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING[2],
  },
  field: {
    flex: 1,
  },
  check: {
    width: CHECK,
    height: CHECK,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
