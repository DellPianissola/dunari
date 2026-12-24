import { StyleSheet, Text, View } from 'react-native';
import type { GoalView } from '@dunari/contracts/ledger';
import {
  buildGoal,
  emptyGoalForm,
  GOAL_TEXTS,
  goalFormOf,
  goalRule,
  goalsOfMonth,
  goalTargetCents,
} from '@dunari/core/lib/goals';
import { formatCents } from '@dunari/core/lib/money';
import { monthLabel, type YearMonth } from '@dunari/core/lib/month';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import {
  BORDER_WIDTH,
  FONT_SIZE,
  FONTS,
  RADIUS,
  SPACING,
  useTheme,
} from '../theme/theme';
import {
  AmountField,
  EntryForm,
  EntrySheet,
  NameField,
  useFormValues,
} from './EntrySheet';
import { Explained } from './Explained';
import { FieldCell, FieldRow } from './FieldRow';
import { TextField } from './TextField';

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
  const { values, set } = useFormValues(() =>
    goal ? goalFormOf(goal) : emptyGoalForm(),
  );
  const built = buildGoal(values, month, goal);
  const fields = 'fields' in built ? built.fields : null;
  const { incomeCents } = goalsOfMonth(ledger, month);
  const target = formatCents(fields ? goalTargetCents(fields, incomeCents) : 0);

  return (
    <EntryForm
      built={built}
      labels={GOAL_TEXTS}
      onSave={(saved) => ledger.saveGoal(goal, saved, month)}
      onRemove={goal ? () => ledger.endGoal(goal, month) : undefined}
      onClose={onClose}
    >
      <NameField
        value={values.name}
        onChangeText={(name) => set({ name })}
        placeholder={GOAL_TEXTS.namePlaceholder}
      />
      <Explained label={GOAL_TEXTS.rule} text={GOAL_TEXTS.ruleHint} />
      <FieldRow>
        <FieldCell>
          <AmountField
            label={GOAL_TEXTS.fixed}
            value={values.fixed}
            onChangeText={(fixed) => set({ fixed })}
          />
        </FieldCell>
        <FieldCell>
          <TextField
            label={`${GOAL_TEXTS.percent} (${GOAL_TEXTS.percentSuffix})`}
            placeholder={GOAL_TEXTS.percentPlaceholder}
            keyboardType="decimal-pad"
            value={values.percent}
            onChangeText={(percent) => set({ percent })}
          />
        </FieldCell>
      </FieldRow>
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
          {GOAL_TEXTS.thisMonth} · {monthLabel(month)}
        </Text>
        <Text style={[styles.rule, { color: colors.text }]}>
          {fields ? goalRule(fields) : GOAL_TEXTS.previewEmpty}
          {fields && fields.percentBps > 0
            ? ` (${formatCents(incomeCents)})`
            : ''}
        </Text>
        <Text
          accessibilityLabel={`${GOAL_TEXTS.thisMonth}, ${target}`}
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
    padding: SPACING[4],
    gap: SPACING[0],
    borderWidth: BORDER_WIDTH,
    borderRadius: RADIUS.control,
  },
  caption: {
    fontFamily: FONTS.medium,
    fontSize: FONT_SIZE.small,
  },
  rule: {
    fontFamily: FONTS.medium,
    fontSize: FONT_SIZE.body,
  },
  target: {
    fontFamily: FONTS.bold,
    fontSize: FONT_SIZE.heading,
    fontVariant: ['tabular-nums'],
  },
});
