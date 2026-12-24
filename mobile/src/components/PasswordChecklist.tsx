import { StyleSheet, Text, View } from 'react-native';
import { passwordChecks } from '@dunari/core/lib/password';
import { APP_TEXTS } from '../texts';
import { FONT_SIZE, FONTS, ICON_SIZE, SPACING, useTheme } from '../theme/theme';
import { Icon } from './Icon';

export function PasswordChecklist({ password }: { password: string }) {
  const { colors } = useTheme();

  return (
    <View style={styles.list}>
      {passwordChecks(password).map((check) => {
        const color = check.met ? colors.positive : colors.muted;
        return (
          <View
            key={check.label}
            accessible
            accessibilityLabel={APP_TEXTS.requirement(check.label, check.met)}
            style={styles.row}
          >
            <Icon
              name={check.met ? 'check-circle' : 'circle-outline'}
              size={ICON_SIZE.sm}
              color={color}
            />
            <Text style={[styles.text, { color }]}>{check.label}</Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: SPACING[1],
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING[2],
  },
  text: {
    fontFamily: FONTS.medium,
    fontSize: FONT_SIZE.label,
  },
});
