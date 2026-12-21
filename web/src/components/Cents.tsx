import { formatCents } from '@dunari/core/lib/money';
import { useCountUp } from '../motion/useCountUp';

export function Cents({ value }: { value: number }) {
  const figure = useCountUp<HTMLSpanElement>(value, formatCents);
  return (
    <span ref={figure} className="dunari-cents">
      {formatCents(value)}
    </span>
  );
}
