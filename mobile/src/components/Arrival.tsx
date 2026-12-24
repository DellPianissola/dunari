import { type ReactNode, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { MOTION } from '../../../brand/theme';
import { EASE_IN_OUT, useGlide, useReducedMotion } from '../motion';
import { SplashScreen } from '../screens/SplashScreen';

export const VEIL_ID = 'arrival-veil';

export function Arrival({ children }: { children: ReactNode }) {
  const still = useReducedMotion();
  const [arrived, setArrived] = useState(false);

  const progress = useGlide(1, {
    from: 0,
    easing: EASE_IN_OUT,
    onEnd: () => setArrived(true),
  });

  return (
    <View style={styles.room}>
      {children}
      {arrived || still ? null : (
        <Animated.View
          testID={VEIL_ID}
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[
            StyleSheet.absoluteFill,
            {
              opacity: progress.interpolate({
                inputRange: [0, 1],
                outputRange: [1, 0],
              }),
              transform: [
                {
                  scale: progress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [1, MOTION.scale.arrive],
                  }),
                },
              ],
            },
          ]}
        >
          <SplashScreen />
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  room: {
    flex: 1,
  },
});
