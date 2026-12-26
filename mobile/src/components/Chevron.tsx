import { Animated } from 'react-native';
import { useGlide } from '../motion';
import { ICON_SIZE, useTheme } from '../theme/theme';
import { Icon } from './Icon';

interface Props {
  open: boolean;
  quiet?: boolean;
}

export function Chevron({ open, quiet = false }: Props) {
  const { colors } = useTheme();
  const turned = useGlide(open ? 1 : 0);

  return (
    <Animated.View
      style={{
        transform: [
          {
            rotate: turned.interpolate({
              inputRange: [0, 1],
              outputRange: ['0deg', '180deg'],
            }),
          },
        ],
      }}
    >
      <Icon
        name="chevron-down"
        size={ICON_SIZE.lg}
        color={open && !quiet ? colors.accent : colors.muted}
      />
    </Animated.View>
  );
}
