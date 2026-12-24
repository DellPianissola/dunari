import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  BORDER_WIDTH,
  FONT_SIZE,
  FONTS,
  ICON_SIZE,
  PILL_RADIUS,
  SPACING,
  TOUCH_MIN,
  useTheme,
} from '../theme/theme';
import { Icon, type IconName } from './Icon';
import { Turn } from './Turn';

interface Props {
  label: string;
  order: string;
  previousLabel: string;
  nextLabel: string;
  onPrevious: () => void;
  onNext: () => void;
}

export function PeriodNavigator({
  label,
  order,
  previousLabel,
  nextLabel,
  onPrevious,
  onNext,
}: Props) {
  const { colors } = useTheme();
  const step = (icon: IconName, name: string, onPress: () => void) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name}
      onPress={onPress}
      style={styles.step}
    >
      <Icon name={icon} size={ICON_SIZE.xxl} color={colors.text} />
    </Pressable>
  );

  return (
    <View
      style={[
        styles.bar,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      {step('chevron-left', previousLabel, onPrevious)}
      <Turn order={order} style={styles.period}>
        <Text
          accessibilityLiveRegion="polite"
          style={[styles.label, { color: colors.text }]}
        >
          {label}
        </Text>
      </Turn>
      {step('chevron-right', nextLabel, onNext)}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: BORDER_WIDTH,
    borderRadius: PILL_RADIUS,
  },
  step: {
    width: TOUCH_MIN + SPACING[0],
    height: TOUCH_MIN,
    alignItems: 'center',
    justifyContent: 'center',
  },
  period: {
    flexGrow: 1,
    flexShrink: 1,
  },
  label: {
    textAlign: 'center',
    fontFamily: FONTS.semibold,
    fontSize: FONT_SIZE.input,
  },
});
