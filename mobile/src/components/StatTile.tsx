import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  BORDER_WIDTH,
  FONT_SIZE,
  FONTS,
  ICON_SIZE,
  RADIUS,
  SPACING,
  useTheme,
} from '../theme/theme';
import { Cents } from './Cents';
import { Icon, type IconName } from './Icon';
import { useMoney } from '@dunari/core/sync/hiddenValues';

interface Props {
  label: string;
  cents: number;
  color: string;
  icon: IconName;
}

export function StatTile({ label, cents, color, icon }: Props) {
  const money = useMoney();
  const { colors } = useTheme();
  const amount = money(cents);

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
      <Cents
        value={cents}
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[styles.value, { color }]}
      />
    </View>
  );
}

export function TileStack({ children }: { children: ReactNode }) {
  return <View style={styles.stack}>{children}</View>;
}

export function TileRow({ children }: { children: ReactNode }) {
  return <View style={styles.row}>{children}</View>;
}

export function balanceColor(
  cents: number,
  colors: { positive: string; negative: string },
): string {
  return cents < 0 ? colors.negative : colors.positive;
}

const styles = StyleSheet.create({
  stack: {
    gap: SPACING[4],
  },
  row: {
    flexDirection: 'row',
    gap: SPACING[4],
  },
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
