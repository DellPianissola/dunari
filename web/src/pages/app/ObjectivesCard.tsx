import { IconCheck, IconFlag, IconPlus } from '@tabler/icons-react';
import type { ObjectiveView } from '@dunari/contracts/ledger';
import type { YearMonth } from '@dunari/core/lib/month';
import {
  OBJECTIVE_TEXTS,
  type ObjectiveRow,
  objectiveProgress,
  objectiveRows,
} from '@dunari/core/lib/objectives';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { Cents } from '../../components/Cents';
import { DepositModal } from '../../components/DepositModal';
import { MotionList } from '../../components/MotionList';
import { Meter } from '../../components/Meter';
import { ObjectiveModal } from '../../components/ObjectiveModal';
import { Card } from '../../components/PageHeader';
import { Targeted, useEntryTarget } from '../../components/entryTarget';
import { ICON_SIZE } from '../../theme';
import { useMoney } from '@dunari/core/sync/hiddenValues';

function ObjectiveItem({
  row,
  onEdit,
  onDeposit,
}: {
  row: ObjectiveRow;
  onEdit(objective: ObjectiveView): void;
  onDeposit(objective: ObjectiveView): void;
}) {
  const money = useMoney();
  const { objective } = row;
  return (
    <li className="dunari-goal" data-met={row.reached ? '' : undefined}>
      <button
        type="button"
        className="dunari-goal-head"
        onClick={() => onEdit(objective)}
      >
        <span aria-hidden className="dunari-goal-badge">
          <IconFlag size={ICON_SIZE.md} />
        </span>
        <span className="dunari-ledger-name">
          <strong>{objective.name}</strong>
          <small>
            {objective.featured
              ? `${OBJECTIVE_TEXTS.featuredTag} · ${objectiveProgress(row, money)}`
              : objectiveProgress(row, money)}
          </small>
        </span>
        <span className="dunari-figure">
          <Cents value={row.savedCents} />
        </span>
      </button>
      <Meter label={objective.name} percent={row.percent} />
      <div className="dunari-goal-foot">
        {row.reached ? (
          <p className="dunari-goal-state" data-met="">
            <IconCheck aria-hidden size={ICON_SIZE.sm} />
            {OBJECTIVE_TEXTS.reached}
          </p>
        ) : (
          <p className="dunari-goal-state">
            {OBJECTIVE_TEXTS.left} {money(row.leftCents)}
          </p>
        )}
        <button
          type="button"
          className="dunari-link"
          aria-label={`${OBJECTIVE_TEXTS.deposit}: ${objective.name}`}
          onClick={() => onDeposit(objective)}
        >
          {OBJECTIVE_TEXTS.deposit}
        </button>
      </div>
    </li>
  );
}

export function ObjectivesCard({ month }: { month: YearMonth }) {
  const { objectives, deposits } = useSpace();
  const editing = useEntryTarget<ObjectiveView>();
  const depositing = useEntryTarget<ObjectiveView>();
  const rows = objectiveRows(objectives, deposits);

  return (
    <Card title={OBJECTIVE_TEXTS.section} info={OBJECTIVE_TEXTS.lead}>
      <MotionList className="dunari-goals" empty={OBJECTIVE_TEXTS.none}>
        {rows.map((row) => (
          <ObjectiveItem
            key={row.objective.id}
            row={row}
            onEdit={editing.open}
            onDeposit={depositing.open}
          />
        ))}
      </MotionList>
      <button
        type="button"
        className="dunari-add"
        onClick={() => editing.open()}
      >
        <IconPlus aria-hidden size={ICON_SIZE.sm} />
        {OBJECTIVE_TEXTS.add}
      </button>
      <Targeted target={editing}>
        {({ opened, turn, item }) => (
          <ObjectiveModal
            opened={opened}
            turn={turn}
            objective={item}
            onClose={editing.close}
          />
        )}
      </Targeted>
      <Targeted target={depositing}>
        {({ opened, turn, item }) => (
          <DepositModal
            opened={opened}
            turn={turn}
            objective={item}
            month={month}
            onClose={depositing.close}
          />
        )}
      </Targeted>
    </Card>
  );
}
