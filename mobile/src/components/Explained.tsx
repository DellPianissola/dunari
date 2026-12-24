import { StyleSheet, View } from 'react-native';
import { FieldLabel } from './FieldLabel';
import { InfoButton } from './InfoButton';

export function Explained({ label, text }: { label: string; text: string }) {
  return (
    <View style={styles.row}>
      <FieldLabel text={label} />
      <InfoButton about={label} text={text} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
