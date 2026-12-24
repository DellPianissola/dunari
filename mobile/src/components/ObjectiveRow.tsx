import type { ObjectiveView } from '@dunari/contracts/ledger';
import { formatCents } from '@dunari/core/lib/money';
import {
  OBJECTIVE_TEXTS,
  type ObjectiveRow as ObjectiveRowData,
} from '@dunari/core/lib/objectives';
import { Button } from './Button';
import { ProgressItem } from './ProgressItem';

interface Props {
  row: ObjectiveRowData;
  onEdit: (objective: ObjectiveView) => void;
  onDeposit: (objective: ObjectiveView) => void;
}

export function ObjectiveRow({ row, onEdit, onDeposit }: Props) {
  const { objective } = row;

  return (
    <ProgressItem
      name={objective.name}
      caption={objective.featured ? OBJECTIVE_TEXTS.featuredTag : null}
      cents={objective.targetCents}
      percent={row.percent}
      finished={row.reached ? OBJECTIVE_TEXTS.reached : null}
      start={`${OBJECTIVE_TEXTS.saved} ${formatCents(row.savedCents)}`}
      end={`${OBJECTIVE_TEXTS.left} ${formatCents(row.leftCents)}`}
      onPress={() => onEdit(objective)}
    >
      <Button
        label={OBJECTIVE_TEXTS.deposit}
        accessibilityLabel={`${OBJECTIVE_TEXTS.deposit}: ${objective.name}`}
        onPress={() => onDeposit(objective)}
        variant="quiet"
        icon="plus"
      />
    </ProgressItem>
  );
}
