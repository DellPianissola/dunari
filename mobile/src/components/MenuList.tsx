import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { mixed } from '../../../brand/contrast';
import { CATEGORY_TINT } from '../../../brand/theme';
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
import { FieldLabel } from './FieldLabel';
import { Icon, type IconName } from './Icon';

const BADGE = SPACING[8] + SPACING[0];

export function MenuGroup({
  title,
  children,
}: {
  title?: string;
  children: ReactNode;
}) {
  const { colors } = useTheme();

  return (
    <View style={styles.group}>
      {title ? <FieldLabel text={title} /> : null}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        {children}
      </View>
    </View>
  );
}

interface RowProps {
  label: string;
  icon: IconName;
  tone?: 'accent' | 'muted' | 'negative';
  value?: string;
  trailing?: IconName | null;
  busy?: boolean;
  disabled?: boolean;
  onPress: () => void;
}

export function MenuRow({
  label,
  icon,
  tone = 'accent',
  value,
  trailing = 'chevron-right',
  busy = false,
  disabled = false,
  onPress,
}: RowProps) {
  const { colors } = useTheme();
  const color = colors[tone];
  const blocked = busy || disabled;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityValue={value ? { text: value } : undefined}
      accessibilityState={{ busy, disabled: blocked }}
      disabled={blocked}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: pressed ? colors.surfaceRaised : 'transparent',
          opacity: disabled ? OPACITY.hint : 1,
        },
      ]}
    >
      <View
        style={[
          styles.badge,
          { backgroundColor: mixed(color, colors.surface, CATEGORY_TINT) },
        ]}
      >
        <Icon name={icon} size={ICON_SIZE.lg} color={color} />
      </View>
      <Text
        numberOfLines={1}
        style={[
          styles.label,
          { color: tone === 'negative' ? colors.negative : colors.text },
        ]}
      >
        {label}
      </Text>
      {value ? (
        <Text style={[styles.value, { color: colors.muted }]}>{value}</Text>
      ) : null}
      {busy ? <ActivityIndicator color={color} /> : null}
      {trailing && !busy ? (
        <Icon name={trailing} size={ICON_SIZE.lg} color={colors.muted} />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  group: {
    gap: SPACING[2],
  },
  card: {
    borderWidth: BORDER_WIDTH,
    borderRadius: RADIUS.card,
    padding: SPACING[0],
  },
  row: {
    minHeight: TOUCH_MIN + SPACING[2],
    paddingHorizontal: SPACING[2],
    borderRadius: RADIUS.control,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING[4],
  },
  badge: {
    width: BADGE,
    height: BADGE,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    flex: 1,
    fontFamily: FONTS.medium,
    fontSize: FONT_SIZE.input,
  },
  value: {
    fontFamily: FONTS.medium,
    fontSize: FONT_SIZE.label,
    fontVariant: ['tabular-nums'],
  },
});
