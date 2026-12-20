import type { ComponentRef, ReactNode, Ref, RefObject } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  View,
} from 'react-native';
import {
  BORDER_WIDTH,
  FONT_SIZE,
  FONTS,
  RADIUS,
  SPACING,
  TOUCH_MIN,
  useTheme,
} from '../theme/theme';

export type TextFieldRef = ComponentRef<typeof TextInput>;

export interface TextFieldInput extends TextInputProps {
  ref?: Ref<TextFieldRef>;
}

interface Props extends TextFieldInput {
  label: string;
  prefix?: string;
  next?: RefObject<TextFieldRef | null>;
  trailing?: ReactNode;
}

export function TextField({
  label,
  prefix,
  next,
  trailing,
  style,
  ...input
}: Props) {
  const { colors } = useTheme();

  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: colors.muted }]}>{label}</Text>
      <View
        style={[
          styles.box,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        {prefix ? (
          <Text style={[styles.prefix, { color: colors.muted }]}>{prefix}</Text>
        ) : null}
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={colors.muted}
          selectionColor={colors.accent}
          style={[styles.input, { color: colors.text }, style]}
          {...input}
          {...(next
            ? {
                returnKeyType: 'next',
                submitBehavior: 'submit',
                onSubmitEditing: () => next.current?.focus(),
              }
            : null)}
        />
        {trailing}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: SPACING[1],
  },
  label: {
    fontFamily: FONTS.medium,
    fontSize: FONT_SIZE.label,
  },
  box: {
    minHeight: TOUCH_MIN + SPACING[0],
    borderWidth: BORDER_WIDTH,
    borderRadius: RADIUS.control,
    flexDirection: 'row',
    alignItems: 'center',
  },
  prefix: {
    paddingLeft: SPACING[4],
    fontFamily: FONTS.medium,
    fontSize: FONT_SIZE.input,
  },
  input: {
    flex: 1,
    paddingHorizontal: SPACING[4],
    paddingVertical: SPACING[3],
    fontFamily: FONTS.regular,
    fontSize: FONT_SIZE.input,
  },
});
