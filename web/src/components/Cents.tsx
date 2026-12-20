import { useState } from 'react';
import { formatCents } from '@dunari/core/lib/money';

export function Cents({ value }: { value: number }) {
  const [shown, setShown] = useState({ value, changed: false });
  if (shown.value !== value) setShown({ value, changed: true });

  return (
    <span
      key={value}
      className="dunari-cents"
      data-changed={shown.changed || undefined}
    >
      {formatCents(value)}
    </span>
  );
}
