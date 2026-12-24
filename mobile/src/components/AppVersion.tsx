import { StyleSheet, Text } from 'react-native';
import { appRelease } from '@dunari/core/lib/version';
import { version } from '../../package.json';
import { FONT_SIZE, FONTS, useTheme } from '../theme/theme';

export function AppVersion() {
  const { colors } = useTheme();
  return (
    <Text style={[styles.text, { color: colors.muted }]}>
      {appRelease(version)}
    </Text>
  );
}

const styles = StyleSheet.create({
  text: {
    textAlign: 'center',
    fontFamily: FONTS.regular,
    fontSize: FONT_SIZE.small,
  },
});
