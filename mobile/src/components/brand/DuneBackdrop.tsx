import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { SCENES } from '../../../../brand/scene';
import { useTheme } from '../../theme/theme';
import { DuneScene } from './DuneScene';

export function DuneBackdrop({ children }: { children: ReactNode }) {
  const { name } = useTheme();

  return (
    <View style={[styles.screen, { backgroundColor: SCENES[name].skyTop }]}>
      <DuneScene theme={name} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
});
