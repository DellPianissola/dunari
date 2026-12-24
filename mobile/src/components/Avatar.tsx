import { StyleSheet, Text, View } from 'react-native';
import { initials } from '@dunari/core/lib/account';
import { FONT_SIZE, FONTS, SPACING, TOUCH_MIN, useTheme } from '../theme/theme';

const LARGE = TOUCH_MIN + SPACING[4];

export function Avatar({
  person,
  large = false,
}: {
  person: string;
  large?: boolean;
}) {
  const { colors } = useTheme();
  const size = large ? LARGE : TOUCH_MIN;

  return (
    <View
      style={[
        styles.disc,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: colors.accent,
        },
      ]}
    >
      <Text
        style={[
          styles.initials,
          {
            color: colors.onAccent,
            fontSize: large ? FONT_SIZE.heading : FONT_SIZE.body,
          },
        ]}
      >
        {initials(person)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  disc: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    fontFamily: FONTS.semibold,
  },
});
