import { StyleSheet, View } from 'react-native';
import { DuneBackdrop } from '../components/brand/DuneBackdrop';
import { Lockup, LOCKUP_SIZE } from '../components/brand/Lockup';

export function SplashScreen() {
  return (
    <DuneBackdrop>
      <View style={styles.center}>
        <Lockup size={LOCKUP_SIZE.splash} />
      </View>
    </DuneBackdrop>
  );
}

const TOP = '38%';

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    paddingTop: TOP,
  },
});
