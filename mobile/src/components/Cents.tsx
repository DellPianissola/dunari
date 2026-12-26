import { Text, type TextProps } from 'react-native';
import { formatCents } from '@dunari/core/lib/money';

export function Cents({ value, ...text }: TextProps & { value: number }) {
  return <Text {...text}>{formatCents(value)}</Text>;
}
