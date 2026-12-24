import { useState } from 'react';
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react';
import { ICON_SIZE } from '../theme';

interface Props {
  label: string;
  previous: string;
  next: string;
  onStep(direction: -1 | 1): void;
}

export function StepNav({ label, previous, next, onStep }: Props) {
  const [direction, setDirection] = useState<-1 | 0 | 1>(0);
  const step = (to: -1 | 1) => {
    setDirection(to);
    onStep(to);
  };

  return (
    <div className="dunari-stepnav">
      <button type="button" aria-label={previous} onClick={() => step(-1)}>
        <IconChevronLeft aria-hidden size={ICON_SIZE.md} />
      </button>
      <span aria-live="polite">
        <span key={label} data-from={direction || undefined}>
          {label}
        </span>
      </span>
      <button type="button" aria-label={next} onClick={() => step(1)}>
        <IconChevronRight aria-hidden size={ICON_SIZE.md} />
      </button>
    </div>
  );
}
