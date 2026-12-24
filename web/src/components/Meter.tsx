import type { CSSProperties } from 'react';

export function Meter({ label, percent }: { label: string; percent: number }) {
  return (
    <div
      className="dunari-meter"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      style={{ '--fill': percent / 100 } as CSSProperties}
    >
      <span />
    </div>
  );
}
