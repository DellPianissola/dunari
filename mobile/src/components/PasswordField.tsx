import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { ACCOUNT_TEXTS } from '@dunari/core/lib/account';
import { ICON_SIZE, TOUCH_MIN, useTheme } from '../theme/theme';
import { Icon } from './Icon';
import { TextField, type TextFieldInput } from './TextField';

export function PasswordField({
  label = ACCOUNT_TEXTS.password,
  ...input
}: TextFieldInput & { label?: string }) {
  const { colors } = useTheme();
  const [shown, setShown] = useState(false);

  return (
    <TextField
      label={label}
      secureTextEntry={!shown}
      autoCapitalize="none"
      autoCorrect={false}
      trailing={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            shown ? ACCOUNT_TEXTS.hidePassword : ACCOUNT_TEXTS.showPassword
          }
          onPress={() => setShown((current) => !current)}
          style={styles.toggle}
        >
          <Icon
            name={shown ? 'eye-off-outline' : 'eye-outline'}
            size={ICON_SIZE.xl}
            color={colors.muted}
          />
        </Pressable>
      }
      {...input}
    />
  );
}

const styles = StyleSheet.create({
  toggle: {
    width: TOUCH_MIN,
    height: TOUCH_MIN,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
