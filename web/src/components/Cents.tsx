import { useMoney } from '@dunari/core/sync/hiddenValues';
import { useCountUp } from '../motion/useCountUp';

export function Cents({ value }: { value: number }) {
  const money = useMoney();
  const figure = useCountUp<HTMLSpanElement>(value, money);
  return (
    <span ref={figure} className="dunari-cents">
      {money(value)}
    </span>
  );
}
