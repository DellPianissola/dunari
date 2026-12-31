import {
  type CSSProperties,
  type ReactElement,
  type ReactNode,
  useId,
  useState,
} from 'react';
import { Tooltip } from '@mantine/core';
import { barPercent, donutArcs } from '@dunari/core/lib/chart';
import { GOAL_TEXTS } from '@dunari/core/lib/goals';
import { SCREEN_TEXTS } from '@dunari/core/lib/screens';
import { useMoney } from '@dunari/core/sync/hiddenValues';
import { color } from '../theme';
import type { LegendRow } from './Legend';

interface TipLine {
  name?: string;
  mark?: ReactNode;
  cents: number;
  percent?: number;
}

interface TipContent {
  title?: string;
  lines: TipLine[];
}

function ChartTip({
  tip,
  children,
}: {
  tip: TipContent | null;
  children: ReactElement;
}) {
  const money = useMoney();
  return (
    <Tooltip.Floating
      disabled={!tip}
      label={
        tip && (
          <>
            {tip.title && <strong>{tip.title}</strong>}
            {tip.lines.map(({ name, mark, cents, percent }, index) => (
              <span key={index}>
                {mark}
                {name}
                <b>{money(cents)}</b>
                {percent !== undefined && <small>{percent}%</small>}
              </span>
            ))}
          </>
        )
      }
    >
      {children}
    </Tooltip.Floating>
  );
}

function useHovered() {
  const [hovered, setHovered] = useState<number | null>(null);
  const hover = (index: number) => ({
    onMouseEnter: () => setHovered(index),
    onMouseLeave: () => setHovered(null),
  });
  return { hovered, hover };
}

function sliceTip(slice: LegendRow | undefined): TipContent | null {
  return slice
    ? {
        lines: [{ ...slice, mark: <i style={{ background: slice.color }} /> }],
      }
    : null;
}

const TAU = Math.PI * 2;
const DONUT = { box: 100, radius: 38, size: 188, gap: 1.2, minArc: 0.4 };
const AREA = { width: 600, height: 150, top: 12, bottom: 8, fillOpacity: 0.28 };

export function Donut({ slices }: { slices: LegendRow[] }) {
  const { hovered, hover } = useHovered();
  const shown = slices.filter((slice) => slice.cents > 0);
  const [first] = useState(shown.length);
  const [most, setMost] = useState(first);
  if (shown.length > most) setMost(shown.length);
  const center = DONUT.box / 2;
  const length = TAU * DONUT.radius;
  const arcs = donutArcs(
    shown.map((slice) => slice.cents),
    length,
  );

  return (
    <ChartTip tip={sliceTip(shown[hovered ?? -1])}>
      <svg
        aria-hidden
        viewBox={`0 0 ${DONUT.box} ${DONUT.box}`}
        width={DONUT.size}
        height={DONUT.size}
        className="dunari-donut"
        style={{ '--dunari-ring': length } as CSSProperties}
      >
        <circle
          cx={center}
          cy={center}
          r={DONUT.radius}
          className="dunari-donut-track"
        />
        {/* Keyed by rank: an arc keyed by slice slides across the ring and opens holes. */}
        {Array.from({ length: Math.max(most, shown.length) }, (_, rank) => {
          const slice = shown[rank];
          const arc = slice ? arcs[rank] : null;
          return (
            <circle
              key={rank}
              data-late={rank >= first ? '' : undefined}
              cx={center}
              cy={center}
              r={DONUT.radius}
              stroke={(slice ?? shown.at(-1))?.color}
              strokeDasharray={`${arc ? Math.max(arc.length - DONUT.gap, DONUT.minArc) : 0} ${length}`}
              strokeDashoffset={arc ? -arc.offset : -length}
              {...(slice ? hover(rank) : null)}
            />
          );
        })}
      </svg>
    </ChartTip>
  );
}

export function StackedBar({ slices }: { slices: LegendRow[] }) {
  const { hovered, hover } = useHovered();
  return (
    <ChartTip tip={sliceTip(slices[hovered ?? -1])}>
      <div aria-hidden className="dunari-stacked">
        {slices.map((slice, index) => (
          <span
            key={slice.key}
            style={{ flexGrow: slice.cents, background: slice.color }}
            {...hover(index)}
          />
        ))}
      </div>
    </ChartTip>
  );
}

export function AreaLine({
  values,
  labels,
  titles,
  highlight,
}: {
  values: number[];
  labels: string[];
  titles: string[];
  highlight: number;
}) {
  const gradient = useId();
  const { hovered, hover } = useHovered();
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
  const place = (index: number) =>
    ({
      '--x': (x(index) / width) * 100,
      '--y': (y(values[index]) / height) * 100,
    }) as CSSProperties;
  const tip = hovered !== null && {
    title: titles[hovered],
    lines: [{ cents: values[hovered] }],
  };

  return (
    <div className="dunari-area">
      <ChartTip tip={tip || null}>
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
            <span className="dunari-area-marker" style={place(highlight)}>
              <span className="dunari-area-dot" />
            </span>
          )}
          {hovered !== null && hovered !== highlight && (
            <span className="dunari-area-hover" style={place(hovered)} />
          )}
          {values.map((_, index) => (
            <span
              key={index}
              aria-hidden
              className="dunari-area-zone"
              style={{
                left: `${((index - 0.5) / steps) * 100}%`,
                width: `${100 / steps}%`,
              }}
              {...hover(index)}
            />
          ))}
        </div>
      </ChartTip>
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
  title: string;
  first: number;
  second: number;
}

const KIND_LABELS: Record<BarKind, string> = {
  income: SCREEN_TEXTS.incomes,
  expense: SCREEN_TEXTS.expenses,
  planned: GOAL_TEXTS.plannedShort,
  done: GOAL_TEXTS.doneShort,
};

const barLine = (kind: BarKind, cents: number): TipLine => ({
  name: KIND_LABELS[kind],
  mark: <i data-kind={kind} />,
  cents,
});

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
  const { hovered, hover } = useHovered();
  const hoveredRow = rows[hovered ?? -1];
  const tip = hoveredRow && {
    title: hoveredRow.title,
    lines: [
      barLine(first, hoveredRow.first),
      barLine(second, hoveredRow.second),
    ],
  };
  return (
    <ChartTip tip={tip ?? null}>
      <div aria-hidden className="dunari-bars">
        {rows.map((row, order) => (
          <div
            key={order}
            className="dunari-bars-month"
            style={{ '--order': order } as CSSProperties}
            {...hover(order)}
          >
            <div className="dunari-bars-pair">
              <span data-kind={first} style={barStyle(row.first, peak)} />
              <span data-kind={second} style={barStyle(row.second, peak)} />
            </div>
            <small>{row.label}</small>
          </div>
        ))}
      </div>
    </ChartTip>
  );
}
