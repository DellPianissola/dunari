import { StyleSheet, Text, View } from 'react-native';
import type { GoalView } from '@dunari/contracts/ledger';
import {
  buildGoal,
  emptyGoalForm,
  GOAL_TEXTS,
  goalFormOf,
  goalLabels,
  goalsOfMonth,
  goalTargetCents,
  isPastEdit,
} from '@dunari/core/lib/goals';
import { monthLabel, monthOf, type YearMonth } from '@dunari/core/lib/month';
import { shareRoom } from '@dunari/core/lib/incomeShare';
import { useMoney } from '@dunari/core/sync/hiddenValues';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import {
  BORDER_WIDTH,
  FONT_SIZE,
  FONTS,
  RADIUS,
  SPACING,
  useTheme,
} from '../theme/theme';
import { EntryForm, EntrySheet, NameField, useFormValues } from './EntrySheet';
import { RepeatFields, RuleFields } from './RuleFields';

interface Props {
  visible: boolean;
  goal: GoalView | null;
  month: YearMonth;
  onClose: () => void;
}

export function GoalSheet({ visible, goal, month, onClose }: Props) {
  return (
    <EntrySheet
      visible={visible}
      title={goal ? GOAL_TEXTS.editGoal : GOAL_TEXTS.newGoal}
      targetId={goal?.id ?? null}
      onClose={onClose}
    >
      <GoalForm goal={goal} month={month} onClose={onClose} />
    </EntrySheet>
  );
}

function GoalForm({ goal, month, onClose }: Omit<Props, 'visible'>) {
  const { colors } = useTheme();
  const ledger = useSpace();
  const money = useMoney();
  const { values, set } = useFormValues(() =>
    goal ? goalFormOf(goal, month) : emptyGoalForm(month),
  );
  const past = isPastEdit(goal !== null, month, monthOf(new Date()));
  const built = buildGoal(
    values,
    month,
    goal,
    shareRoom(ledger, month, { goalId: goal?.id }, past),
  );
  const fields = 'fields' in built ? built.fields : null;
  const { incomeCents } = goalsOfMonth(ledger, month);
  const target = money(fields ? goalTargetCents(fields, incomeCents) : 0);

  return (
    <EntryForm
      built={built}
      labels={goalLabels(past, month)}
      onSave={(saved) => ledger.saveGoal(goal, saved, month)}
      onRemove={goal ? () => ledger.endGoal(goal, month) : undefined}
      onClose={onClose}
    >
      <NameField
        value={values.name}
        onChangeText={(name) => set({ name })}
        placeholder={GOAL_TEXTS.namePlaceholder}
      />
      <RuleFields
        label={GOAL_TEXTS.rule}
        hint={GOAL_TEXTS.ruleHint}
        fixed={values.fixed}
        percent={values.percent}
        onChange={set}
      />
      <RepeatFields
        month={month}
        past={past}
        original={goal}
        repeat={values.repeat}
        until={values.until}
        onChange={set}
      />
      <View
        style={[
          styles.preview,
          {
            backgroundColor: colors.surfaceRaised,
            borderColor: colors.border,
          },
        ]}
      >
        <Text style={[styles.caption, { color: colors.muted }]}>
          {monthLabel(month)}
        </Text>
        <Text
          accessibilityLabel={`${monthLabel(month)}, ${target}`}
          style={[styles.target, { color: colors.accent }]}
        >
          {target}
        </Text>
      </View>
    </EntryForm>
  );
}

const styles = StyleSheet.create({
  preview: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: SPACING[4],
    gap: SPACING[0],
    borderWidth: BORDER_WIDTH,
    borderRadius: RADIUS.control,
  },
  caption: {
    fontFamily: FONTS.medium,
    fontSize: FONT_SIZE.label,
  },
  target: {
    fontFamily: FONTS.bold,
    fontSize: FONT_SIZE.heading,
    fontVariant: ['tabular-nums'],
  },
});
