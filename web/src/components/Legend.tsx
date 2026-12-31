import { MotionList } from './MotionList';
import { useMoney } from '@dunari/core/sync/hiddenValues';

export interface LegendRow {
  key: string;
  name: string;
  color: string;
  cents: number;
  percent: number;
}

export function Legend({ rows }: { rows: LegendRow[] }) {
  const money = useMoney();
  return (
    <MotionList className="dunari-legend">
      {rows.map((row) => (
        <li key={row.key}>
          <i style={{ background: row.color }} />
          <span>{row.name}</span>
          <span className="dunari-figure">{money(row.cents)}</span>
          <small>{row.percent}%</small>
        </li>
      ))}
    </MotionList>
  );
}
