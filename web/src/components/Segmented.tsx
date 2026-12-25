import { type CSSProperties, useId } from 'react';
import type { Icon } from '@tabler/icons-react';
import { ICON_SIZE } from '../theme';
import './segmented.css';

const ICON_STROKE = 1.6;

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: Icon;
}

interface Props<T extends string> {
  label: string;
  options: SegmentedOption<T>[];
  value: T;
  onChange(value: T): void;
}

export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: Props<T>) {
  const name = useId();
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="dunari-segmented"
      data-icons={options.every((option) => option.icon) ? '' : undefined}
      style={
        {
          '--at': options.findIndex((option) => option.value === value),
          '--count': options.length,
        } as CSSProperties
      }
    >
      {options.map(({ icon: OptionIcon, ...option }) => (
        <label key={option.value} title={OptionIcon && option.label}>
          <input
            type="radio"
            name={name}
            aria-label={option.label}
            checked={option.value === value}
            onChange={() => onChange(option.value)}
          />
          {OptionIcon ? (
            <OptionIcon aria-hidden size={ICON_SIZE.md} stroke={ICON_STROKE} />
          ) : (
            option.label
          )}
        </label>
      ))}
    </div>
  );
}
