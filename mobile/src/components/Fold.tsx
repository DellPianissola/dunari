import {
  type ReactNode,
  use,
  useEffectEvent,
  useLayoutEffect,
  useRef,
} from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { EASE_IN_OUT, shiftOf, useReducedMotion, useRuns } from '../motion';
import { ReflowContext } from './Flow';
import type { ViewRef } from './layer';
import { loose } from './loose';
import { placeOf } from './rowPlaces';

export const FOLD_ID = 'fold';
export const FOLD_WINDOW_ID = 'fold-window';
export const FOLD_CONTENT_ID = 'fold-content';

interface Props {
  open: boolean;
  children: ReactNode;
}

export function Fold({ open, children }: Props) {
  const still = useReducedMotion();
  const above = use(ReflowContext);
  const pane = useRef<ViewRef>(null);
  const shown = useRef(open);
  const [runs, run] = useRuns<{ by: number }>(EASE_IN_OUT);

  const follow = useEffectEvent(() => {
    if (shown.current === open) return;
    shown.current = open;
    above();
    if (still || !pane.current) return;
    const { height } = placeOf(pane.current);
    if (height > 0) run({ by: open ? -height : height });
  });
  useLayoutEffect(() => {
    follow();
  }, [open]);

  const full = open ? 0 : (runs.findLast(({ by }) => by > 0)?.by ?? 0);
  const resting = runs.length === 0;

  return (
    <View
      testID={FOLD_ID}
      collapsable={false}
      pointerEvents={open ? 'auto' : 'none'}
      accessibilityElementsHidden={!open}
      importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
      style={open ? null : styles.shut}
    >
      <Animated.View
        ref={pane}
        testID={FOLD_WINDOW_ID}
        collapsable={false}
        pointerEvents="box-none"
        style={[
          open ? null : loose,
          open && resting ? null : styles.clip,
          !open && resting ? styles.away : null,
          { transform: [{ translateY: -full }, ...shiftOf(runs)] },
        ]}
      >
        <Animated.View
          testID={FOLD_CONTENT_ID}
          style={{ transform: [{ translateY: full }, ...shiftOf(runs, -1)] }}
        >
          {children}
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  shut: {
    height: 0,
  },
  clip: {
    overflow: 'hidden',
  },
  away: {
    opacity: 0,
  },
});
