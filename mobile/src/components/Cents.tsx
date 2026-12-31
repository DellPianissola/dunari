import { Text, type TextProps } from 'react-native';
import { useMoney } from '../useMoney';
import { useCount } from '../motion';

export function Cents({ value, ...text }: TextProps & { value: number }) {
  const money = useMoney();
  return <Text {...text}>{money(useCount(value))}</Text>;
}
