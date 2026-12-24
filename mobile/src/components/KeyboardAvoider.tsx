import { KeyboardAvoidingView, type ViewProps } from 'react-native';

export function KeyboardAvoider({ children, ...view }: ViewProps) {
  return (
    // Edge-to-edge Android never resizes the window: `height` hides the fields.
    <KeyboardAvoidingView behavior="padding" {...view}>
      {children}
    </KeyboardAvoidingView>
  );
}
