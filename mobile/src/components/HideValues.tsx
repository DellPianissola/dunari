import { Pressable } from 'react-native';
import { SCREEN_TEXTS } from '@dunari/core/lib/screens';
import {
  toggleHiddenValues,
  useHiddenValues,
} from '@dunari/core/sync/hiddenValues';
import { ICON_SIZE, OPACITY, TOUCH_MIN, useTheme } from '../theme/theme';
import { Icon } from './Icon';

export function HideValues() {
  const { colors } = useTheme();
  const hidden = useHiddenValues();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={SCREEN_TEXTS.hideValues}
      accessibilityState={{ checked: hidden }}
      hitSlop={(TOUCH_MIN - ICON_SIZE.lg) / 2}
      onPress={toggleHiddenValues}
      style={({ pressed }) => ({ opacity: pressed ? OPACITY.pressedRow : 1 })}
    >
      <Icon
        name={hidden ? 'eye-off-outline' : 'eye-outline'}
        size={ICON_SIZE.lg}
        color={colors.muted}
      />
    </Pressable>
  );
}
