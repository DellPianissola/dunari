import { StyleSheet, View } from 'react-native';
import type { CategoryView } from '@dunari/core/api/spaces';
import { categoryColorKey, categoryIconKey } from '@dunari/core/lib/categories';
import {
  categoryHex,
  ICON_SIZE,
  RADIUS,
  TOUCH_MIN,
  useTheme,
} from '../theme/theme';
import { CATEGORY_ICON_NAMES } from './categoryIcons';
import { Icon } from './Icon';

export function CategoryBadge({ category }: { category?: CategoryView }) {
  const { name, colors } = useTheme();

  return (
    <View style={[styles.badge, { backgroundColor: colors.surfaceRaised }]}>
      <Icon
        name={CATEGORY_ICON_NAMES[categoryIconKey(category?.icon ?? '')]}
        size={ICON_SIZE.xl}
        color={categoryHex(categoryColorKey(category?.color ?? ''), name)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    width: TOUCH_MIN,
    height: TOUCH_MIN,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
