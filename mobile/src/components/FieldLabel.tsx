import { StyleSheet, Text } from 'react-native';
import { FONT_SIZE, FONTS, useTheme } from '../theme/theme';

export function FieldLabel({
  text,
  heading = false,
}: {
  text: string;
  heading?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Text
      accessibilityRole={heading ? 'header' : undefined}
      style={[styles.label, { color: colors.muted }]}
    >
      {text}
    </Text>
  );
}

const styles = StyleSheet.create({
  label: {
    flexShrink: 1,
    fontFamily: FONTS.medium,
    fontSize: FONT_SIZE.label,
  },
});
