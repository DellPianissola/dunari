import {
  ActivityIndicator,
  Animated,
  Pressable,
  StyleSheet,
  Text,
} from 'react-native';
import { usePress } from '../motion';
import {
  BORDER_WIDTH,
  FONT_SIZE,
  FONTS,
  ICON_SIZE,
  OPACITY,
  RADIUS,
  SPACING,
  TOUCH_MIN,
  useTheme,
} from '../theme/theme';
import { Icon, type IconName } from './Icon';

type Variant = 'primary' | 'quiet' | 'danger';

interface Props {
  label: string;
  accessibilityLabel?: string;
  onPress: () => void;
  variant?: Variant;
  disabled?: boolean;
  busy?: boolean;
  icon?: IconName;
}

export function Button({
  label,
  accessibilityLabel = label,
  onPress,
  variant = 'primary',
  disabled = false,
  busy = false,
  icon,
}: Props) {
  const { colors } = useTheme();
  const filled = variant === 'primary';
  const blocked = disabled || busy;
  const ink = {
    primary: colors.onAccent,
    quiet: colors.text,
    danger: colors.negative,
  }[variant];
  const color = blocked ? colors.muted : ink;
  const { scale, onPressIn, onPressOut } = usePress();

  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ disabled: blocked, busy }}
        disabled={blocked}
        onPress={onPress}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        style={({ pressed }) => [
          styles.button,
          {
            backgroundColor: blocked
              ? colors.surfaceRaised
              : filled
                ? colors.accent
                : 'transparent',
            borderColor: filled || blocked ? 'transparent' : colors.border,
            opacity: pressed ? OPACITY.pressed : 1,
          },
        ]}
      >
        {busy ? <ActivityIndicator size="small" color={color} /> : null}
        {icon && !busy ? (
          <Icon name={icon} size={ICON_SIZE.lg} color={color} />
        ) : null}
        <Text style={[styles.label, { color }]}>{label}</Text>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: TOUCH_MIN + SPACING[0],
    paddingHorizontal: SPACING[6],
    borderRadius: RADIUS.control,
    borderWidth: BORDER_WIDTH,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING[2],
  },
  label: {
    fontFamily: FONTS.semibold,
    fontSize: FONT_SIZE.input,
  },
});
