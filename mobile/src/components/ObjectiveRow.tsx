import type { ObjectiveView } from '@dunari/contracts/ledger';
import {
  OBJECTIVE_TEXTS,
  type ObjectiveRow as ObjectiveRowData,
} from '@dunari/core/lib/objectives';
import { Button } from './Button';
import { ProgressItem } from './ProgressItem';
import { useMoney } from '@dunari/core/sync/hiddenValues';

interface Props {
  row: ObjectiveRowData;
  onEdit: (objective: ObjectiveView) => void;
  onDeposit: (objective: ObjectiveView) => void;
}

export function ObjectiveRow({ row, onEdit, onDeposit }: Props) {
  const money = useMoney();
  const { objective } = row;

  return (
    <ProgressItem
      name={objective.name}
      caption={objective.featured ? OBJECTIVE_TEXTS.featuredTag : null}
      cents={objective.targetCents}
      percent={row.percent}
      finished={row.reached ? OBJECTIVE_TEXTS.reached : null}
      start={`${OBJECTIVE_TEXTS.saved} ${money(row.savedCents)}`}
      end={`${OBJECTIVE_TEXTS.left} ${money(row.leftCents)}`}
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
