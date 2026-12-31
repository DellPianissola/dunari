import { useDeferredValue, useState } from 'react';
import type { ExpenseView } from '@dunari/core/api/spaces';
import { type EntryGroup, entryGroups } from '@dunari/core/lib/entryGroups';
import { emptyText } from '@dunari/core/lib/filters';
import { toggled } from '@dunari/core/lib/lists';
import type { YearMonth } from '@dunari/core/lib/month';
import { SCREEN_TEXTS } from '@dunari/core/lib/screens';
import {
  useFilteredSpace,
  useLedgerFilter,
} from '@dunari/core/sync/ledgerFilter';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { useTheme } from '../theme/theme';
import { Card, MutedLine } from './Card';
import { ExpenseGroup } from './ExpenseGroup';
import { Rows } from './Rows';
import { useMoney } from '@dunari/core/sync/hiddenValues';

interface Props {
  month: YearMonth;
  onEdit: (expense: ExpenseView) => void;
}

export function ExpenseList({ month, onEdit }: Props) {
  const money = useMoney();
  const { expenses, categories, filtering } = useFilteredSpace();
  const order = useDeferredValue(useLedgerFilter().order);
  const { expenses: all } = useSpace();
  const { colors } = useTheme();
  const [folded, setFolded] = useState<EntryGroup['kind'][]>([]);
  const groups = entryGroups({
    shown: expenses,
    all,
    month,
    order,
    categories,
  });
  const total = groups.reduce((sum, { cents }) => sum + cents, 0);

  return (
    <Card
      title={SCREEN_TEXTS.entriesOfMonth}
      aside={groups.length > 0 ? money(total) : undefined}
      asideColor={colors.accent}
    >
      <Rows
        order={month}
        empty={<MutedLine text={emptyText('expenses', filtering)} />}
      >
        {groups.map((group, index) => (
          <ExpenseGroup
            key={group.kind}
            group={group}
            titled={groups.length > 1}
            first={index === 0}
            folded={folded.includes(group.kind)}
            onToggle={() => setFolded(toggled(folded, group.kind))}
            month={month}
            onEdit={onEdit}
          />
        ))}
      </Rows>
    </Card>
  );
}
