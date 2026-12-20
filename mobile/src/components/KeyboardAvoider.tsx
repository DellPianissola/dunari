import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

interface Props {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}

export function KeyboardAvoider({ children, style }: Props) {
  return (
    // Edge-to-edge Android never resizes the window: `height` hides the fields.
    <KeyboardAvoidingView behavior="padding" style={style}>
      {children}
    </KeyboardAvoidingView>
  );
}
