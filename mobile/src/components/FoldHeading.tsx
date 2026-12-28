import type { ReactNode } from 'react';
import {
  Pressable,
  type StyleProp,
  StyleSheet,
  Text,
  type TextStyle,
  View,
  type ViewStyle,
} from 'react-native';
import {
  FONT_SIZE,
  FONTS,
  ICON_SIZE,
  OPACITY,
  SPACING,
  TOUCH_MIN,
  useTheme,
} from '../theme/theme';
import { Chevron } from './Chevron';

interface Props {
  title: string;
  label?: string;
  open: boolean;
  onToggle: () => void;
  titleColor?: string;
  aside?: string;
  asideColor?: string;
  extra?: ReactNode;
  action?: ReactNode;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}

export function FoldHeading({
  title,
  label = title,
  open,
  onToggle,
  titleColor,
  aside,
  asideColor,
  extra,
  action,
  style,
  textStyle,
}: Props) {
  const { colors } = useTheme();

  return (
    <Pressable
      accessible={false}
      onPress={onToggle}
      style={({ pressed }) => [
        styles.heading,
        style,
        { opacity: pressed ? OPACITY.pressedRow : 1 },
      ]}
    >
      <View style={styles.titled}>
        <Text
          accessibilityRole="header"
          style={[
            styles.title,
            { color: titleColor ?? colors.text },
            textStyle,
          ]}
        >
          {title}
        </Text>
        {extra}
      </View>
      {aside ? (
        <Text
          style={[
            styles.aside,
            { color: asideColor ?? colors.text },
            textStyle,
          ]}
        >
          {aside}
        </Text>
      ) : null}
      {action}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ expanded: open }}
        onPress={onToggle}
        hitSlop={(TOUCH_MIN - ICON_SIZE.lg) / 2}
      >
        <Chevron open={open} quiet />
      </Pressable>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  heading: {
    minHeight: TOUCH_MIN,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING[2],
  },
  titled: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  title: {
    flexShrink: 1,
    fontFamily: FONTS.semibold,
    fontSize: FONT_SIZE.lead,
  },
  aside: {
    fontFamily: FONTS.semibold,
    fontSize: FONT_SIZE.input,
    fontVariant: ['tabular-nums'],
  },
});
