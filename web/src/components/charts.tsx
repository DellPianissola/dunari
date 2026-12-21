import { type CSSProperties, useId } from 'react';
import { barPercent, donutArcs } from '@dunari/core/lib/chart';
import { color } from '../theme';

export interface Slice {
  key: string;
  value: number;
  color: string;
}

const TAU = Math.PI * 2;
const DONUT = { box: 100, radius: 38, size: 188, gap: 1.2, minArc: 0.4 };
const AREA = { width: 600, height: 150, top: 12, bottom: 8, fillOpacity: 0.28 };

export function Donut({ slices }: { slices: Slice[] }) {
  const center = DONUT.box / 2;
  const length = TAU * DONUT.radius;
  const arcs = donutArcs(
    slices.map((slice) => slice.value),
    length,
  );

  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${DONUT.box} ${DONUT.box}`}
      width={DONUT.size}
      height={DONUT.size}
      className="dunari-donut"
    >
      <circle
        cx={center}
        cy={center}
        r={DONUT.radius}
        className="dunari-donut-track"
      />
      {slices.map((slice, index) =>
        arcs[index].length > 0 ? (
          <circle
            key={slice.key}
            cx={center}
            cy={center}
            r={DONUT.radius}
            stroke={slice.color}
            strokeDasharray={`${Math.max(arcs[index].length - DONUT.gap, DONUT.minArc)} ${length}`}
            strokeDashoffset={-arcs[index].offset}
          />
        ) : null,
      )}
    </svg>
  );
}

export function StackedBar({ slices }: { slices: Slice[] }) {
  return (
    <div aria-hidden className="dunari-stacked">
      {slices.map((slice) => (
        <span
          key={slice.key}
          style={{ flexGrow: slice.value, background: slice.color }}
        />
      ))}
    </div>
  );
}

export function AreaLine({
  values,
  labels,
  highlight,
}: {
  values: number[];
  labels: string[];
  highlight: number;
}) {
  const gradient = useId();
  const { width, height, top, bottom } = AREA;
  const min = Math.min(0, ...values);
  const max = Math.max(1, ...values);
  const steps = Math.max(values.length - 1, 1);
  const x = (index: number) => (index / steps) * width;
  const y = (value: number) =>
    height - bottom - ((value - min) / (max - min)) * (height - top - bottom);
  const line = values
    .map((value, index) => `${index ? 'L' : 'M'}${x(index)} ${y(value)}`)
    .join(' ');
  const marked = values[highlight];

  return (
    <div className="dunari-area">
      <div className="dunari-area-plot">
        <svg
          aria-hidden
          viewBox={`0 0 ${width} ${height}`}
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1">
              <stop
                offset="0"
                stopColor={color('accent')}
                stopOpacity={AREA.fillOpacity}
              />
              <stop offset="1" stopColor={color('accent')} stopOpacity="0" />
            </linearGradient>
          </defs>
          {min < 0 && (
            <line
              x1="0"
              x2={width}
              y1={y(0)}
              y2={y(0)}
              className="dunari-area-zero"
            />
          )}
          <path
            d={`${line} L${width} ${height} L0 ${height} Z`}
            fill={`url(#${gradient})`}
          />
          <path
            d={line}
            className="dunari-area-line"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {marked !== undefined && (
          <span
            className="dunari-area-marker"
            style={
              {
                '--x': (x(highlight) / width) * 100,
                '--y': (y(marked) / height) * 100,
              } as CSSProperties
            }
          >
            <span className="dunari-area-dot" />
          </span>
        )}
      </div>
      <div className="dunari-area-labels">
        {labels.map((label) => (
          <span key={label}>{label}</span>
        ))}
      </div>
    </div>
  );
}

export type BarKind = 'income' | 'expense' | 'planned' | 'done';

export interface BarPair {
  label: string;
  first: number;
  second: number;
}

function barStyle(value: number, peak: number): CSSProperties {
  return { '--bar': `${barPercent(value, peak)}%` } as CSSProperties;
}

export function PairedBars({
  rows,
  kinds = ['income', 'expense'],
}: {
  rows: BarPair[];
  kinds?: [BarKind, BarKind];
}) {
  const peak = Math.max(...rows.flatMap((row) => [row.first, row.second]));
  const [first, second] = kinds;
  return (
    <div aria-hidden className="dunari-bars">
      {rows.map((row, order) => (
        <div
          key={order}
          className="dunari-bars-month"
          style={{ '--order': order } as CSSProperties}
        >
          <div className="dunari-bars-pair">
            <span data-kind={first} style={barStyle(row.first, peak)} />
            <span data-kind={second} style={barStyle(row.second, peak)} />
          </div>
          <small>{row.label}</small>
        </div>
      ))}
    </div>
  );
}
