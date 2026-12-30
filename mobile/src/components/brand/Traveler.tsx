import { useEffect, useId, useMemo, useState } from 'react';
import { Animated } from 'react-native';
import Svg, { ClipPath, Defs, Path } from 'react-native-svg';
import { MOTION } from '../../../../brand/theme';
import {
  GUIDE_TONES,
  guideFrame,
  paintGuide,
} from '../../../../brand/traveler';
import { EASE_IN_OUT, useReducedMotion } from '../../motion';
import { SPACING, useTheme } from '../../theme/theme';
import { sketchPen } from './sketch';

const BREATH_MS = MOTION.duration.count * 2;
const LIFT = -SPACING[0];

export function Traveler({ size, still }: { size: number; still?: boolean }) {
  const { name } = useTheme();
  const calm = useReducedMotion() || still;
  const clip = `guide${useId().replace(/[^A-Za-z0-9]/g, '')}`;
  const { width, height } = guideFrame(size);
  const [breath] = useState(() => new Animated.Value(0));
  const { shapes, clips } = useMemo(() => {
    const pen = sketchPen();
    paintGuide(pen, size, GUIDE_TONES[name], 0);
    return pen.sketch;
  }, [name, size]);

  useEffect(() => {
    if (calm) return;
    const step = (toValue: number) =>
      Animated.timing(breath, {
        toValue,
        duration: BREATH_MS,
        easing: EASE_IN_OUT,
        useNativeDriver: true,
      });
    const breathing = Animated.loop(Animated.sequence([step(1), step(0)]));
    breathing.start();
    return () => {
      breathing.stop();
      breath.setValue(0);
    };
  }, [breath, calm]);

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        transform: [
          {
            translateY: breath.interpolate({
              inputRange: [0, 1],
              outputRange: [0, LIFT],
            }),
          },
        ],
      }}
    >
      <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        <Defs>
          {clips.map((d, index) => (
            <ClipPath key={index} id={`${clip}${index}`}>
              <Path d={d} />
            </ClipPath>
          ))}
        </Defs>
        {shapes.map((shape, index) => (
          <Path
            key={index}
            d={shape.d}
            fill={shape.fill ?? 'none'}
            stroke={shape.stroke}
            strokeWidth={shape.strokeWidth}
            clipPath={
              shape.clip === undefined
                ? undefined
                : `url(#${clip}${shape.clip})`
            }
          />
        ))}
      </Svg>
    </Animated.View>
  );
}
