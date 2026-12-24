import { Children, type ReactNode } from 'react';
import { useListMotion } from '../motion/useListMotion';

interface Props {
  className: string;
  order?: string;
  empty?: string;
  children: ReactNode;
}

export function MotionList({ className, order, empty, children }: Props) {
  const list = useListMotion<HTMLUListElement>({ order });
  const none = empty !== undefined && Children.count(children) === 0;
  return (
    <ul ref={list} className={className}>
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
