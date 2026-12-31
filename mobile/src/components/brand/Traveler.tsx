import { useEffect, useId, useMemo, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { ClipPath, Defs, Path } from 'react-native-svg';
import {
  GUIDE_TONES,
  guideFrame,
  MILLISECONDS,
  paintGuide,
  SCARF_PERIOD_SECONDS,
} from '../../../../brand/traveler';
import { useReducedMotion } from '../../motion';
import { useTheme } from '../../theme/theme';
import { type Shape, sketchPen } from './sketch';

export const SCARF_ID = 'traveler-scarf';
const SCARF_FRAMES = 16;
const CUT = 0.001;

function scarfFade(wave: Animated.Value, frame: number) {
  if (frame === 0)
    return wave.interpolate({
      inputRange: [0, 1, 1 + CUT],
      outputRange: [1, 1, 0],
      extrapolate: 'clamp',
    });
  if (frame === SCARF_FRAMES)
    return wave.interpolate({
      inputRange: [frame - 1, frame],
      outputRange: [0, 1],
      extrapolate: 'clamp',
    });
  return wave.interpolate({
    inputRange: [frame - 1, frame, frame + 1, frame + 1 + CUT],
    outputRange: [0, 1, 1, 0],
    extrapolate: 'clamp',
  });
}

function Shapes({ shapes, clip }: { shapes: Shape[]; clip?: string }) {
  return shapes.map((shape, index) => (
    <Path
      key={index}
      d={shape.d}
      fill={shape.fill ?? 'none'}
      stroke={shape.stroke}
      strokeWidth={shape.strokeWidth}
      clipPath={
        clip === undefined || shape.clip === undefined
          ? undefined
          : `url(#${clip}${shape.clip})`
      }
    />
  ));
}

export function Traveler({ size, still }: { size: number; still?: boolean }) {
  const { name } = useTheme();
  const calm = useReducedMotion() || still;
  const clip = `guide${useId().replace(/[^A-Za-z0-9]/g, '')}`;
  const { width, height } = guideFrame(size);
  const box = `0 0 ${width} ${height}`;
  const [wave] = useState(() => new Animated.Value(0));
  const { body, scarves } = useMemo(() => {
    const tones = GUIDE_TONES[name];
    const drawn = (time: number, part: 'body' | 'scarf') => {
      const pen = sketchPen();
      paintGuide(pen, size, tones, time, part);
      return pen.sketch;
    };
    return {
      body: drawn(0, 'body'),
      scarves: Array.from(
        { length: SCARF_FRAMES + 1 },
        (_, frame) =>
          drawn((frame / SCARF_FRAMES) * SCARF_PERIOD_SECONDS, 'scarf').shapes,
      ),
    };
  }, [name, size]);

  useEffect(() => {
    if (calm) return;
    const waving = Animated.loop(
      Animated.timing(wave, {
        toValue: SCARF_FRAMES,
        duration: SCARF_PERIOD_SECONDS * MILLISECONDS,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    waving.start();
    return () => {
      waving.stop();
      wave.setValue(0);
    };
  }, [calm, wave]);

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width, height }}
    >
      {(calm ? scarves.slice(0, 1) : scarves).map((shapes, frame) => (
        <Animated.View
          key={frame}
          testID={SCARF_ID}
          style={[
            StyleSheet.absoluteFill,
            { opacity: calm ? 1 : scarfFade(wave, frame) },
          ]}
        >
          <Svg width={width} height={height} viewBox={box}>
            <Shapes shapes={shapes} />
          </Svg>
        </Animated.View>
      ))}
      <Svg width={width} height={height} viewBox={box}>
        <Defs>
          {body.clips.map((d, index) => (
            <ClipPath key={index} id={`${clip}${index}`}>
              <Path d={d} />
            </ClipPath>
          ))}
        </Defs>
        <Shapes shapes={body.shapes} clip={clip} />
      </Svg>
    </View>
  );
}
