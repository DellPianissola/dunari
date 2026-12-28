import { type ReactNode, use, useLayoutEffect, useRef, useState } from 'react';
import {
  Animated,
  type ColorValue,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native';
import {
  EASE_IN_OUT,
  type Resize,
  shiftOf,
  useReducedMotion,
  useRuns,
} from '../motion';
import { BORDER_WIDTH } from '../theme/theme';
import { PageContext, ReflowContext } from './Flow';
import type { ViewRef } from './layer';
import { placeOf } from './rowPlaces';

export const BACKDROP_ID = 'backdrop';
export const BACKDROP_CAP_ID = 'backdrop-cap';
export const CLIP_ID = 'clip';
export const UNDER_ID = 'under';

interface Options {
  easing?: typeof EASE_IN_OUT;
  ready?: boolean;
}

export interface Resizing {
  runs: Resize[];
  taller: number;
  shorter: number;
}

// docs/adr/0009-design-system-dunari.md
export function useResize({
  easing = EASE_IN_OUT,
  ready = true,
}: Options = {}) {
  const still = useReducedMotion();
  const above = use(ReflowContext);
  const page = use(PageContext);
  const box = useRef<ViewRef>(null);
  const shown = useRef<number | null>(null);
  const measuredOn = useRef(page);
  const [runs, run] = useRuns<{ by: number }>(easing);
  const [, measure] = useState(0);
  const [reflow] = useState(() => () => measure((times) => times + 1));

  useLayoutEffect(() => {
    const was = shown.current;
    const now = box.current ? placeOf(box.current).height : null;
    shown.current = now;
    const turned = measuredOn.current !== page;
    measuredOn.current = page;
    if (turned || was === null || now === null || now === was) return;
    above();
    if (!still && ready) run({ by: was - now });
  });

  const [settle] = useState(() => () => {
    if (box.current) shown.current = placeOf(box.current).height;
  });

  const sum = (sign: number) =>
    runs.reduce((total, { by }) => total + Math.max(0, sign * by), 0);
  const resizing: Resizing = { runs, taller: sum(1), shorter: sum(-1) };
  return { box, reflow, settle, resizing };
}

interface ClipProps {
  runs: Resize[];
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  children: ReactNode;
}

export function Clip({ runs, style, contentStyle, children }: ClipProps) {
  const growing = runs.filter(({ by }) => by < 0);
  return (
    <Animated.View
      testID={CLIP_ID}
      pointerEvents="box-none"
      style={[
        style,
        growing.length > 0 ? styles.clip : null,
        { transform: shiftOf(growing) },
      ]}
    >
      <Animated.View
        style={[contentStyle, { transform: shiftOf(growing, -1) }]}
      >
        {children}
      </Animated.View>
    </Animated.View>
  );
}

interface UnderProps {
  resizing: Resizing;
  stretch?: boolean;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}

export function Under({
  resizing: { runs, shorter },
  stretch = false,
  style,
  children,
}: UnderProps) {
  return (
    <Animated.View
      testID={UNDER_ID}
      style={[
        style,
        stretch && shorter > 0 ? { marginBottom: -shorter } : null,
        { transform: shiftOf(runs) },
      ]}
    >
      {children}
    </Animated.View>
  );
}

interface BackdropProps {
  resizing: Resizing;
  radius: number;
  backgroundColor: ColorValue;
  borderColor: ColorValue;
}

export function Backdrop({
  resizing: { runs, taller },
  radius,
  backgroundColor,
  borderColor,
}: BackdropProps) {
  const look = { backgroundColor, borderColor };

  if (runs.length === 0) {
    return (
      <View
        testID={BACKDROP_ID}
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          look,
          styles.whole,
          { borderRadius: radius },
        ]}
      />
    );
  }
  return (
    <>
      <Animated.View
        testID={BACKDROP_ID}
        pointerEvents="none"
        style={[
          styles.body,
          {
            bottom: radius - taller,
            transform: [{ translateY: -taller }, ...shiftOf(runs)],
          },
        ]}
      >
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            look,
            styles.flatBottom,
            { borderTopLeftRadius: radius, borderTopRightRadius: radius },
            { transform: [{ translateY: taller }, ...shiftOf(runs, -1)] },
          ]}
        />
      </Animated.View>
      <Animated.View
        testID={BACKDROP_CAP_ID}
        pointerEvents="none"
        style={[
          styles.cap,
          look,
          styles.flatTop,
          {
            height: radius,
            borderBottomLeftRadius: radius,
            borderBottomRightRadius: radius,
            transform: shiftOf(runs),
          },
        ]}
      />
    </>
  );
}

const styles = StyleSheet.create({
  clip: {
    overflow: 'hidden',
  },
  body: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    overflow: 'hidden',
  },
  cap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  whole: {
    borderWidth: BORDER_WIDTH,
  },
  flatBottom: {
    borderTopWidth: BORDER_WIDTH,
    borderLeftWidth: BORDER_WIDTH,
    borderRightWidth: BORDER_WIDTH,
  },
  flatTop: {
    borderBottomWidth: BORDER_WIDTH,
    borderLeftWidth: BORDER_WIDTH,
    borderRightWidth: BORDER_WIDTH,
  },
});
