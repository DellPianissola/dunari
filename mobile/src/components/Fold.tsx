import type { ReactNode, RefObject } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import type { ViewRef } from './layer';
import { loose } from './loose';

export const FOLD_ID = 'fold';
export const FOLD_CONTENT_ID = 'fold-content';

interface Props {
  open: boolean;
  content: RefObject<ViewRef | null>;
  height: Animated.Value | number | undefined;
  children: ReactNode;
}

export function Fold({ open, content, height, children }: Props) {
  return (
    <Animated.View
      testID={FOLD_ID}
      collapsable={false}
      pointerEvents={open ? 'auto' : 'none'}
      accessibilityElementsHidden={!open}
      importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
      style={[styles.window, { height }]}
    >
      <View
        ref={content}
        testID={FOLD_CONTENT_ID}
        collapsable={false}
        style={height === undefined ? null : loose}
      >
        {children}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  window: {
    overflow: 'hidden',
  },
});
