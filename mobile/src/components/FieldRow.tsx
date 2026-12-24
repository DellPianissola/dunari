import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { SPACING } from '../theme/theme';

export function FieldRow({ children }: { children: ReactNode }) {
  return <View style={styles.row}>{children}</View>;
}

export function FieldCell({
  wide = false,
  children,
}: {
  wide?: boolean;
  children: ReactNode;
}) {
  return <View style={wide ? styles.wide : styles.cell}>{children}</View>;
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: SPACING[3],
  },
  cell: {
    flex: 1,
    minWidth: 0,
  },
  wide: {
    flex: 1.3,
    minWidth: 0,
  },
});
