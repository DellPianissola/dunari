import {
  type CSSProperties,
  type KeyboardEvent,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { Button } from '@mantine/core';
import { useFocusTrap, useMergedRef } from '@mantine/hooks';
import {
  TOUR_TEXTS,
  type TourBox,
  type TourStep,
  type TourStepKey,
  tourPlacement,
  tourProgress,
  tourStepsFor,
} from '@dunari/core/lib/tour';
import { SPACING } from '../theme';

const ROOM = { gap: SPACING[4], margin: SPACING[5] };
const HALO = SPACING[1];

export const tourTarget = (key: TourStepKey) => ({ 'data-tour': key });

const targetOf = (key: TourStepKey) =>
  document.querySelector<HTMLElement>(`[data-tour="${key}"]`);

function haloOf(target: HTMLElement): TourBox {
  const box = target.getBoundingClientRect();
  return {
    top: box.top - HALO,
    left: box.left - HALO,
    width: box.width + HALO * 2,
    height: box.height + HALO * 2,
  };
}

export function Tour({ open, onClose }: { open: boolean; onClose(): void }) {
  return open ? <TourSteps onClose={onClose} /> : null;
}

function TourSteps({ onClose }: { onClose(): void }) {
  const [steps, setSteps] = useState<TourStep[]>([]);
  const [index, setIndex] = useState(0);
  const [from, setFrom] = useState<-1 | 1>(1);
  const [spot, setSpot] = useState<TourBox | null>(null);
  const [place, setPlace] = useState<{ top: number; left: number } | null>(
    null,
  );
  const card = useRef<HTMLDivElement>(null);
  const cardRef = useMergedRef(card, useFocusTrap());
  const titleId = useId();
  const step = steps[index];
  const last = index === steps.length - 1;

  useLayoutEffect(() => {
    setSteps(tourStepsFor((key) => targetOf(key) !== null));
  }, []);

  useLayoutEffect(() => {
    const target = step && targetOf(step.key);
    if (!target) return;
    target.scrollIntoView({ block: 'center' });
    const measure = () => {
      const halo = haloOf(target);
      setSpot(halo);
      if (!card.current) return;
      setPlace(
        tourPlacement(
          halo,
          {
            width: card.current.offsetWidth,
            height: card.current.offsetHeight,
          },
          { width: window.innerWidth, height: window.innerHeight },
          ROOM,
        ),
      );
    };
    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [step]);

  const go = (by: -1 | 1) => {
    if (index + by < 0) return;
    if (index + by >= steps.length) return onClose();
    setFrom(by);
    setIndex(index + by);
  };

  useEffect(() => {
    // The menu that starts the tour hands focus back to its button after closing.
    const keepFocus = (event: FocusEvent) => {
      if (card.current?.contains(event.target as Node)) return;
      card.current?.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    };
    document.addEventListener('focusin', keepFocus);
    return () => document.removeEventListener('focusin', keepFocus);
  }, []);

  const onKeyDown = ({ key }: KeyboardEvent) => {
    if (key === 'Escape') onClose();
    else if (key === 'ArrowRight') go(1);
    else if (key === 'ArrowLeft') go(-1);
  };

  if (!step) return null;

  return (
    <div className="dunari-tour" onKeyDown={onKeyDown}>
      {spot && <div aria-hidden className="dunari-tour-spot" style={spot} />}
      <div
        key={step.key}
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="dunari-tour-card"
        data-placed={place ? true : undefined}
        style={{ ...place, '--step-from': from } as CSSProperties}
      >
        <p className="dunari-caption">{tourProgress(index, steps.length)}</p>
        <h2 id={titleId}>{step.title}</h2>
        <p>{step.body}</p>
        <div className="dunari-tour-actions">
          {!last && (
            <button type="button" className="dunari-link" onClick={onClose}>
              {TOUR_TEXTS.skip}
            </button>
          )}
          {index > 0 && (
            <Button variant="default" onClick={() => go(-1)}>
              {TOUR_TEXTS.back}
            </Button>
          )}
          <Button data-autofocus onClick={() => go(1)}>
            {last ? TOUR_TEXTS.done : TOUR_TEXTS.next}
          </Button>
        </div>
      </div>
    </div>
  );
}
