import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react';
import { ICON_SIZE } from '../theme';

interface Props {
  label: string;
  previous: string;
  next: string;
  onStep(direction: -1 | 1): void;
}

export function StepNav({ label, previous, next, onStep }: Props) {
  return (
    <div className="dunari-stepnav">
      <button type="button" aria-label={previous} onClick={() => onStep(-1)}>
        <IconChevronLeft aria-hidden size={ICON_SIZE.md} />
      </button>
      <span aria-live="polite">{label}</span>
      <button type="button" aria-label={next} onClick={() => onStep(1)}>
        <IconChevronRight aria-hidden size={ICON_SIZE.md} />
      </button>
    </div>
  );
}
