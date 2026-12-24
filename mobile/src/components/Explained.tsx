import { StyleSheet, View } from 'react-native';
import { MutedLine } from './Card';
import { FieldLabel } from './FieldLabel';
import { useExplained } from './useExplained';

export function Explained({ label, text }: { label: string; text: string }) {
  const { open, button } = useExplained(label);

  return (
    <View>
      <View style={styles.row}>
        <FieldLabel text={label} />
        {button}
      </View>
      {open ? <MutedLine text={text} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
