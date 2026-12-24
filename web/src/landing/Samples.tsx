import type { ReactNode } from 'react';
import { formatCents } from '@dunari/core/lib/money';
import { INSTALLMENTS, MONTH, SHARED, SITE_TEXTS, YEAR } from './texts';

const amount = (cents: number) =>
  `${cents < 0 ? '−' : ''}${formatCents(Math.abs(cents))}`;
const total = (lines: { cents: number }[]) =>
  lines.reduce((sum, { cents }) => sum + cents, 0);

function Sample({
  title,
  label,
  figure,
  children,
}: {
  title: string;
  label: string;
  figure?: string;
  children: ReactNode;
}) {
  return (
    <figure className="site-sample">
      <p className="site-sample-title">{title}</p>
      <p className="site-sample-label">{label}</p>
      {figure && <p className="site-sample-figure">{figure}</p>}
      {children}
      <figcaption>{SITE_TEXTS.example}</figcaption>
    </figure>
  );
}

function Lines({
  lines,
}: {
  lines: { name: string; detail: string; cents: number }[];
}) {
  return (
    <ul className="site-lines">
      {lines.map(({ name, detail, cents }) => (
        <li key={name}>
          <strong>{name}</strong>
          <small>{detail}</small>
          <span data-income={cents > 0 || undefined}>{amount(cents)}</span>
        </li>
      ))}
    </ul>
  );
}

export function MonthSample() {
  return (
    <Sample
      title={MONTH.title}
      label={MONTH.label}
      figure={amount(total(MONTH.lines))}
    >
      <Lines lines={MONTH.lines} />
    </Sample>
  );
}

export function InstallmentsSample() {
  const { title, label, count, paid, cents } = INSTALLMENTS;
  return (
    <Sample
      title={`${title}, ${count} de ${formatCents(cents)}`}
      label={label}
      figure={amount((count - paid) * cents)}
    >
      <ol className="site-parcels">
        {YEAR.months.slice(0, count).map(({ month }, index) => (
          <li key={month} data-paid={index < paid || undefined}>
            {month}
            <small>{index < paid ? 'paga' : 'vem aí'}</small>
          </li>
        ))}
      </ol>
    </Sample>
  );
}

export function YearSample() {
  const tallest = Math.max(...YEAR.months.map(({ cents }) => cents));
  return (
    <Sample title={YEAR.title} label={YEAR.label}>
      <ol className="site-bars">
        {YEAR.months.map(({ month, cents }) => (
          <li
            key={month}
            data-note={
              month === YEAR.worst
                ? 'worst'
                : month === YEAR.relief
                  ? 'relief'
                  : undefined
            }
          >
            <span>{formatCents(cents)}</span>
            <i style={{ height: `${Math.round((cents / tallest) * 100)}%` }} />
            <small>{month}</small>
          </li>
        ))}
      </ol>
    </Sample>
  );
}

export function SharedSample() {
  return (
    <Sample
      title={SHARED.title}
      label={SHARED.label}
      figure={formatCents(-total(SHARED.lines))}
    >
      <Lines lines={SHARED.lines} />
    </Sample>
  );
}
