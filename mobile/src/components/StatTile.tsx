import { StyleSheet, Text, View } from 'react-native';
import { formatCents } from '@dunari/core/lib/money';
import {
  BORDER_WIDTH,
  FONT_SIZE,
  FONTS,
  ICON_SIZE,
  RADIUS,
  SPACING,
  useTheme,
} from '../theme/theme';
import { Icon, type IconName } from './Icon';

interface Props {
  label: string;
  cents: number;
  color: string;
  icon: IconName;
}

export function StatTile({ label, cents, color, icon }: Props) {
  const { colors } = useTheme();
  const amount = formatCents(cents);

  return (
    <View
      accessible
      accessibilityLabel={`${label}, ${amount}`}
      style={[
        styles.tile,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <View style={styles.heading}>
        <Icon name={icon} size={ICON_SIZE.md} color={color} />
        <Text numberOfLines={1} style={[styles.label, { color: colors.muted }]}>
          {label}
        </Text>
      </View>
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[styles.value, { color }]}
      >
        {amount}
      </Text>
    </View>
  );
}

export function balanceColor(
  cents: number,
  colors: { positive: string; negative: string },
): string {
  return cents < 0 ? colors.negative : colors.positive;
}

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    padding: SPACING[5],
    gap: SPACING[1],
    borderWidth: BORDER_WIDTH,
    borderRadius: RADIUS.mobileCard,
  },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING[1],
  },
  label: {
    flexShrink: 1,
    fontFamily: FONTS.medium,
    fontSize: FONT_SIZE.label,
  },
  value: {
    fontFamily: FONTS.bold,
    fontSize: FONT_SIZE.heading,
    fontVariant: ['tabular-nums'],
  },
});
