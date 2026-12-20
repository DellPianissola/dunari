import { formatCents } from '@dunari/core/lib/money';

export interface LegendRow {
  key: string;
  name: string;
  color: string;
  cents: number;
  percent: number;
}

export function Legend({ rows }: { rows: LegendRow[] }) {
  return (
    <ul className="dunari-legend">
      {rows.map((row) => (
        <li key={row.key}>
          <i style={{ background: row.color }} />
          <span>{row.name}</span>
          <span className="dunari-figure">{formatCents(row.cents)}</span>
          <small>{row.percent}%</small>
        </li>
      ))}
    </ul>
  );
}
