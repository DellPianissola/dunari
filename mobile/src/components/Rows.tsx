import { Children, Fragment, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { Flow } from './Flow';
import { Slide } from './Slide';

const EMPTY_KEY = 'empty';

interface Props {
  order?: string;
  empty?: ReactNode;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}

export function Rows({ order = '', empty, style, children }: Props) {
  const bare = Children.toArray(children).length === 0 && empty;

  return (
    <Slide order={order} style={style}>
      <Flow order={order}>
        {bare ? <Fragment key={EMPTY_KEY}>{empty}</Fragment> : children}
      </Flow>
    </Slide>
  );
}
