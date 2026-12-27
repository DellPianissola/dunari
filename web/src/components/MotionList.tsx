import { Children, type ReactNode } from 'react';
import { useMergedRef } from '@mantine/hooks';
import type { Fit } from '../motion/useFit';
import { useListMotion } from '../motion/useListMotion';

interface Props {
  className: string;
  order?: string;
  empty?: string;
  fit?: Fit<HTMLUListElement>;
  children: ReactNode;
}

export function MotionList({ className, order, empty, fit, children }: Props) {
  const list = useMergedRef(
    useListMotion<HTMLUListElement>({ order }),
    fit?.list,
  );
  const none = empty !== undefined && Children.count(children) === 0;
  return (
    <ul
      ref={list}
      className={className}
      data-fit={fit && (fit.full ? 'full' : 'loose')}
    >
      {none ? (
        <li key="empty" role="presentation" className="dunari-empty">
          {empty}
        </li>
      ) : (
        children
      )}
    </ul>
  );
}
