import { StyleSheet, Text, View } from 'react-native';
import {
  BORDER_WIDTH,
  FONT_SIZE,
  FONTS,
  ICON_SIZE,
  lineHeight,
  RADIUS,
  SPACING,
  useTheme,
} from '../theme/theme';
import { Icon, type IconName } from './Icon';

type Tone = 'negative' | 'positive' | 'muted';

interface Props {
  text: string;
  tone: Tone;
  icon: IconName;
}

export function Notice({ text, tone, icon }: Props) {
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
    </View>
  );
}

const styles = StyleSheet.create({
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING[2],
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
});
