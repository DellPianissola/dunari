import type { ReactNode } from 'react';
import { useListMotion } from '../motion/useListMotion';

interface Props {
  step: string;
  depth: number;
  children: ReactNode;
}

export function ModalSteps({ step, depth, children }: Props) {
  const steps = useListMotion<HTMLDivElement>({ order: String(depth) });
  return (
    <div ref={steps} className="dunari-modal-steps">
      <div key={step} className="dunari-modal-step">
        {children}
      </div>
    </div>
  );
}
