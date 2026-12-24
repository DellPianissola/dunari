import { type ReactNode, use, useState } from 'react';
import {
  Animated,
  type StyleProp,
  StyleSheet,
  useWindowDimensions,
  View,
  type ViewStyle,
} from 'react-native';
import { AtRest, useGlide, useReducedMotion } from '../motion';
import { SPACING } from '../theme/theme';

export const LEAVING_PAGE_ID = 'leaving-page';

const NEAR = SPACING[8];
const MAX_PAGES = 3;

interface Page {
  id: number;
  order: string;
  slot: number;
  height?: number;
  children: ReactNode;
}

interface Props {
  order: string;
  whole?: boolean;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}

export function Turn({ order, whole = false, style, children }: Props) {
  const still = useReducedMotion();
  const atRest = use(AtRest);
  const { width } = useWindowDimensions();
  const [pages, setPages] = useState<Page[]>([
    { id: 0, order, slot: 0, children },
  ]);
  const page = pages[pages.length - 1];
  const at = useGlide(page.slot, {
    onEnd: () =>
      setPages((current) => (current.length > 1 ? current.slice(-1) : current)),
  });

  if (page.order !== order) {
    const slot = still ? page.slot : page.slot + (order > page.order ? 1 : -1);
    const past = still ? [] : pages.filter((item) => item.slot !== slot);
    setPages([
      ...past.slice(1 - MAX_PAGES),
      { id: page.id + 1, order, slot, children },
    ]);
  } else if (page.children !== children) {
    setPages([...pages.slice(0, -1), { ...page, children }]);
  }

  const measure = (id: number, height: number) =>
    setPages((current) =>
      current.map((item) => (item.id === id ? { ...item, height } : item)),
    );
  const distance = whole ? width : NEAR;
  const place = (slot: number) => {
    const inputRange = [slot - 1, slot, slot + 1];
    return {
      opacity: whole
        ? 1
        : at.interpolate({
            inputRange,
            outputRange: [0, 1, 0],
            extrapolate: 'clamp',
          }),
      transform: [
        {
          translateX: at.interpolate({
            inputRange,
            outputRange: [distance, 0, -distance],
          }),
        },
      ],
    };
  };

  return (
    <View style={style}>
      {(still ? pages.slice(-1) : pages).map((shown) => {
        const leaving = shown.id !== page.id;
        return (
          <Animated.View
            key={shown.id}
            testID={leaving ? LEAVING_PAGE_ID : undefined}
            pointerEvents={leaving ? 'none' : 'auto'}
            accessibilityElementsHidden={leaving}
            importantForAccessibility={leaving ? 'no-hide-descendants' : 'auto'}
            onLayout={
              leaving
                ? undefined
                : (event) => measure(shown.id, event.nativeEvent.layout.height)
            }
            style={[
              style,
              leaving ? [styles.leaving, { height: shown.height }] : null,
              place(shown.slot),
            ]}
          >
            <AtRest value={atRest || leaving}>{shown.children}</AtRest>
          </Animated.View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  leaving: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
});
