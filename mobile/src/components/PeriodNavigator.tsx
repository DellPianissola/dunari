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
import { Slide } from './Slide';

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
      <View style={styles.period}>
        <Slide order={order}>
          <Text
            accessibilityLiveRegion="polite"
            numberOfLines={1}
            style={[styles.label, { color: colors.text }]}
          >
            {label}
          </Text>
        </Slide>
      </View>
      {step('chevron-right', nextLabel, onNext)}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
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
    flex: 1,
  },
  label: {
    textAlign: 'center',
    fontFamily: FONTS.semibold,
    fontSize: FONT_SIZE.input,
  },
});
