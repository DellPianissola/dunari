import '../src/runtime';

import { AuthProvider } from '@dunari/core/auth/AuthContext';
import { useHiddenValuesSettled } from '@dunari/core/sync/hiddenValues';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useReducedMotion } from '../src/motion';
import { useFontsSettled } from '../src/theme/fonts';
import { useTheme } from '../src/theme/theme';

export default function RootLayout() {
  const theme = useTheme();
  useReducedMotion();
  const fontsSettled = useFontsSettled();
  const valuesSettled = useHiddenValuesSettled();

  if (!fontsSettled || !valuesSettled) return null;

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <StatusBar style={theme.name === 'dark' ? 'light' : 'dark'} />
        <AuthProvider>
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: theme.colors.background },
            }}
          />
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
