import { Pressable, StyleSheet, Text } from 'react-native';
import {
  BORDER_WIDTH,
  FONT_SIZE,
  FONTS,
  ICON_SIZE,
  OPACITY,
  PILL_RADIUS,
  SPACING,
  TOUCH_MIN,
  useTheme,
} from '../theme/theme';
import { Icon, type IconName } from './Icon';

interface Props {
  label: string;
  icon: IconName;
  filled?: boolean;
  count?: number;
  onPress: () => void;
}

export function RoundButton({
  label,
  icon,
  filled = false,
  count = 0,
  onPress,
}: Props) {
  const { colors } = useTheme();
  const color = filled ? colors.onAccent : colors.text;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        count > 0 ? styles.counted : null,
        {
          backgroundColor: filled ? colors.accent : colors.surface,
          borderColor: filled ? colors.accent : colors.border,
          opacity: pressed ? OPACITY.pressed : 1,
        },
      ]}
    >
      <Icon name={icon} size={ICON_SIZE.lg} color={color} />
      {count > 0 ? (
        <Text style={[styles.count, { color }]}>{count}</Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minWidth: TOUCH_MIN,
    height: TOUCH_MIN,
    borderWidth: BORDER_WIDTH,
    borderRadius: PILL_RADIUS,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING[1],
  },
  counted: {
    paddingHorizontal: SPACING[3],
  },
  count: {
    fontFamily: FONTS.semibold,
    fontSize: FONT_SIZE.label,
  },
});
