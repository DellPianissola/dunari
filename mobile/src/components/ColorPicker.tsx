import { useId, useState } from 'react';
import {
  type GestureResponderEvent,
  type LayoutChangeEvent,
  StyleSheet,
  View,
  type ViewProps,
} from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { type CustomColor, customColorOf } from '@dunari/core/lib/categories';
import { CATEGORY_TEXTS } from '@dunari/core/lib/categoryForms';
import { hexOf, type Hsv, hsvOf, HUE_MAX } from '@dunari/core/lib/color';
import {
  BORDER_WIDTH,
  RADIUS,
  SPACING,
  TOUCH_MIN,
  useTheme,
} from '../theme/theme';
import { TextField } from './TextField';

const AREA_HEIGHT = TOUCH_MIN * 2.5;
const BAR_HEIGHT = SPACING[7];
const KNOB = SPACING[7];
const HUE_STEP = 10;
const HUE_STOPS = [0, 60, 120, 180, 240, 300, 360];
const WHITE = hexOf({ hue: 0, saturation: 0, value: 1 });
const BLACK = hexOf({ hue: 0, saturation: 0, value: 0 });

const share = (at: number, size: number): number =>
  size > 0 ? Math.min(Math.max(at / size, 0), 1) : 0;

function dragging(onDrag: (x: number, y: number) => void): ViewProps {
  const move = ({ nativeEvent }: GestureResponderEvent) =>
    onDrag(nativeEvent.locationX, nativeEvent.locationY);
  return {
    onStartShouldSetResponder: () => true,
    onMoveShouldSetResponder: () => true,
    onResponderTerminationRequest: () => false,
    // `true` keeps the sheet from scrolling under the finger on Android.
    onResponderGrant: (event) => {
      move(event);
      return true;
    },
    onResponderMove: move,
  };
}

interface Props {
  value: CustomColor;
  onChange: (color: CustomColor) => void;
}

export function ColorPicker({ value, onChange }: Props) {
  const { colors } = useTheme();
  const id = useId();
  const [width, setWidth] = useState(0);
  const [picked, setPicked] = useState({ value, hsv: hsvOf(value) });
  const [typed, setTyped] = useState<string>(value);
  if (picked.value !== value) {
    setPicked({ value, hsv: hsvOf(value) });
    setTyped(value);
  }
  const { hsv } = picked;

  const pick = (patch: Partial<Hsv>) => {
    const next = { ...hsv, ...patch };
    const color = hexOf(next);
    setPicked({ value: color, hsv: next });
    setTyped(color);
    onChange(color);
  };
  const turn = (step: number) =>
    pick({ hue: Math.min(Math.max(hsv.hue + step, 0), HUE_MAX) });
  const measure = (event: LayoutChangeEvent) =>
    setWidth(event.nativeEvent.layout.width);
  const knob = (left: number, top: number, color: string) => (
    <View
      pointerEvents="none"
      style={[
        styles.knob,
        {
          left: left - KNOB / 2,
          top: top - KNOB / 2,
          backgroundColor: color,
          borderColor: colors.surface,
          outlineColor: colors.text,
        },
      ]}
    />
  );

  return (
    <View style={styles.picker}>
      <View
        testID="color-shade"
        accessible
        accessibilityLabel={CATEGORY_TEXTS.shade}
        onLayout={measure}
        style={{ height: AREA_HEIGHT }}
        {...dragging((x, y) =>
          pick({
            saturation: share(x, width),
            value: 1 - share(y, AREA_HEIGHT),
          }),
        )}
      >
        <Svg width={width} height={AREA_HEIGHT} pointerEvents="none">
          <Defs>
            <LinearGradient id={`${id}-tint`} x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor={WHITE} />
              <Stop
                offset="1"
                stopColor={hexOf({ hue: hsv.hue, saturation: 1, value: 1 })}
              />
            </LinearGradient>
            <LinearGradient id={`${id}-dark`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={BLACK} stopOpacity="0" />
              <Stop offset="1" stopColor={BLACK} stopOpacity="1" />
            </LinearGradient>
          </Defs>
          {[`${id}-tint`, `${id}-dark`].map((fill) => (
            <Rect
              key={fill}
              width={width}
              height={AREA_HEIGHT}
              rx={RADIUS.control}
              fill={`url(#${fill})`}
            />
          ))}
        </Svg>
        {knob(hsv.saturation * width, (1 - hsv.value) * AREA_HEIGHT, value)}
      </View>
      <View
        testID="color-hue"
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={CATEGORY_TEXTS.hue}
        accessibilityValue={{ min: 0, max: HUE_MAX, now: Math.round(hsv.hue) }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={({ nativeEvent }) =>
          turn(nativeEvent.actionName === 'increment' ? HUE_STEP : -HUE_STEP)
        }
        style={styles.hue}
        {...dragging((x) => pick({ hue: share(x, width) * HUE_MAX }))}
      >
        <Svg width={width} height={BAR_HEIGHT} pointerEvents="none">
          <Defs>
            <LinearGradient id={`${id}-hue`} x1="0" y1="0" x2="1" y2="0">
              {HUE_STOPS.map((hue) => (
                <Stop
                  key={hue}
                  offset={hue / HUE_MAX}
                  stopColor={hexOf({ hue, saturation: 1, value: 1 })}
                />
              ))}
            </LinearGradient>
          </Defs>
          <Rect
            width={width}
            height={BAR_HEIGHT}
            rx={BAR_HEIGHT / 2}
            fill={`url(#${id}-hue)`}
          />
        </Svg>
        {knob(
          (hsv.hue / HUE_MAX) * width,
          TOUCH_MIN / 2,
          hexOf({ hue: hsv.hue, saturation: 1, value: 1 }),
        )}
      </View>
      <TextField
        label={CATEGORY_TEXTS.colorCode}
        placeholder={CATEGORY_TEXTS.colorPlaceholder}
        autoCapitalize="characters"
        autoCorrect={false}
        value={typed}
        onChangeText={(text) => {
          const color = customColorOf(text);
          setTyped(text);
          if (!color) return;
          setPicked({ value: color, hsv: hsvOf(color) });
          onChange(color);
        }}
        onBlur={() => setTyped(value)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  picker: {
    gap: SPACING[3],
  },
  hue: {
    height: TOUCH_MIN,
    justifyContent: 'center',
  },
  knob: {
    position: 'absolute',
    width: KNOB,
    height: KNOB,
    borderRadius: KNOB / 2,
    borderWidth: BORDER_WIDTH * 3,
    outlineWidth: BORDER_WIDTH,
  },
});
