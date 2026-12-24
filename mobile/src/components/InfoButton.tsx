import { Pressable, StyleSheet } from 'react-native';
import { SCREEN_TEXTS } from '@dunari/core/lib/screens';
import { ICON_SIZE, SPACING, TOUCH_MIN, useTheme } from '../theme/theme';
import { Icon } from './Icon';

interface Props {
  about: string;
  open: boolean;
  onPress: () => void;
}

export function InfoButton({ about, open, onPress }: Props) {
  const { colors } = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${SCREEN_TEXTS.info}: ${about}`}
      accessibilityState={{ expanded: open }}
      onPress={onPress}
      style={styles.button}
    >
      <Icon
        name={open ? 'information' : 'information-outline'}
        size={ICON_SIZE.md}
        color={open ? colors.accent : colors.muted}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: TOUCH_MIN,
    height: TOUCH_MIN,
    marginVertical: -SPACING[4],
    alignItems: 'center',
    justifyContent: 'center',
  },
});
