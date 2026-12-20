import { render } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

const METRICS = {
  frame: { x: 0, y: 0, width: 360, height: 760 },
  insets: { top: 24, left: 0, right: 0, bottom: 16 },
};

export function inScreen(element: ReactElement) {
  return (
    <SafeAreaProvider initialMetrics={METRICS}>{element}</SafeAreaProvider>
  );
}

export function renderScreen(element: ReactElement) {
  return render(inScreen(element));
}
