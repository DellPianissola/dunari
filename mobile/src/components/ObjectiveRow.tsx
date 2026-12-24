import { StyleSheet, Text, View } from 'react-native';
import type { ObjectiveView } from '@dunari/contracts/ledger';
import { formatCents } from '@dunari/core/lib/money';
import {
  OBJECTIVE_TEXTS,
  type ObjectiveRow as ObjectiveRowData,
  objectiveProgress,
} from '@dunari/core/lib/objectives';
import { FONT_SIZE, FONTS, SPACING, useTheme } from '../theme/theme';
import { Button } from './Button';
import { ListRow } from './ListRow';
import { Meter } from './Meter';

interface Props {
  row: ObjectiveRowData;
  onEdit: (objective: ObjectiveView) => void;
  onDeposit: (objective: ObjectiveView) => void;
}

export function ObjectiveRow({ row, onEdit, onDeposit }: Props) {
  const { colors } = useTheme();
  const { objective } = row;
  const tone = row.reached ? colors.positive : colors.accent;

  return (
    <View style={styles.objective}>
      <ListRow
        name={objective.name}
        caption={
          objective.featured
            ? `${OBJECTIVE_TEXTS.featuredTag} · ${objectiveProgress(row)}`
            : objectiveProgress(row)
        }
        cents={row.savedCents}
        onPress={() => onEdit(objective)}
      />
      <Meter label={objective.name} percent={row.percent} color={tone} />
      <View style={styles.foot}>
        <Text
          style={[
            styles.state,
            { color: row.reached ? colors.positive : colors.muted },
          ]}
        >
          {row.reached
            ? OBJECTIVE_TEXTS.reached
            : `${OBJECTIVE_TEXTS.left} ${formatCents(row.leftCents)}`}
        </Text>
        <Button
          label={OBJECTIVE_TEXTS.deposit}
          accessibilityLabel={`${OBJECTIVE_TEXTS.deposit}: ${objective.name}`}
          onPress={() => onDeposit(objective)}
          variant="quiet"
          icon="plus"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  objective: {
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
