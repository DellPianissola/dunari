import type { ReactNode } from 'react';
import { useListMotion } from '../motion/useListMotion';

export function NoticeSlot({ children }: { children: ReactNode }) {
  const slot = useListMotion<HTMLDivElement>();
  return (
    <div ref={slot} className="dunari-notice-slot">
      {children}
    </div>
  );
}
