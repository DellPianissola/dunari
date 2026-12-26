import { StyleSheet } from 'react-native';

// In flow, Yoga squeezes the content to 0 inside a window of height 0.
export const { loose } = StyleSheet.create({
  loose: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
});
