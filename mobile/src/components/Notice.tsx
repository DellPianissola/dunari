import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  BORDER_WIDTH,
  FONT_SIZE,
  FONTS,
  ICON_SIZE,
  lineHeight,
  OPACITY,
  RADIUS,
  SPACING,
  TOUCH_MIN,
  useTheme,
} from '../theme/theme';
import { Icon, type IconName } from './Icon';

type Tone = 'negative' | 'positive' | 'muted';

interface Action {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}

interface Props {
  text: string;
  tone: Tone;
  icon: IconName;
  action?: Action | null;
  close?: Pick<Action, 'label' | 'onPress'>;
}

export function Notice({ text, tone, icon, action, close }: Props) {
  const { colors } = useTheme();
  const color = colors[tone];

  return (
    <View
      accessibilityRole="alert"
      style={[
        styles.notice,
        { backgroundColor: colors.surfaceRaised, borderColor: colors.border },
      ]}
    >
      <Icon name={icon} size={ICON_SIZE.md} color={color} />
      <Text style={[styles.text, { color }]}>{text}</Text>
      {action ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: action.disabled }}
          disabled={action.disabled}
          onPress={action.onPress}
          hitSlop={(TOUCH_MIN - lineHeight(FONT_SIZE.label)) / 2}
          style={({ pressed }) => ({
            opacity: pressed || action.disabled ? OPACITY.pressed : 1,
          })}
        >
          <Text style={[styles.action, { color: colors.accent }]}>
            {action.label}
          </Text>
        </Pressable>
      ) : null}
      {close ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={close.label}
          onPress={close.onPress}
          hitSlop={(TOUCH_MIN - ICON_SIZE.lg) / 2}
          style={({ pressed }) => ({ opacity: pressed ? OPACITY.pressed : 1 })}
        >
          <Icon name="close" size={ICON_SIZE.lg} color={colors.muted} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING[3],
    paddingHorizontal: SPACING[4],
    paddingVertical: SPACING[3],
    borderWidth: BORDER_WIDTH,
    borderRadius: RADIUS.control,
  },
  text: {
    flex: 1,
    fontFamily: FONTS.medium,
    fontSize: FONT_SIZE.label,
    lineHeight: lineHeight(FONT_SIZE.label),
  },
  action: {
    fontFamily: FONTS.semibold,
    fontSize: FONT_SIZE.label,
    lineHeight: lineHeight(FONT_SIZE.label),
  },
});
