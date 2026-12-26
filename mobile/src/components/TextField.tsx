import {
  type ComponentRef,
  type ReactNode,
  type Ref,
  type RefObject,
  use,
} from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  View,
} from 'react-native';
import { AtRest } from '../motion';
import {
  BORDER_WIDTH,
  FONT_SIZE,
  FONTS,
  RADIUS,
  SPACING,
  TOUCH_MIN,
  useTheme,
} from '../theme/theme';
import { FieldLabel } from './FieldLabel';

export type TextFieldRef = ComponentRef<typeof TextInput>;

export interface TextFieldInput extends TextInputProps {
  ref?: Ref<TextFieldRef>;
}

export interface TextFieldProps extends TextFieldInput {
  label: string;
  bare?: boolean;
  prefix?: string;
  next?: RefObject<TextFieldRef | null>;
  trailing?: ReactNode;
}

export function TextField({
  label,
  bare = false,
  prefix,
  next,
  trailing,
  style,
  autoFocus,
  ...input
}: TextFieldProps) {
  const { colors } = useTheme();
  const atRest = use(AtRest);

  return (
    <View style={styles.field}>
      {bare ? null : <FieldLabel text={label} />}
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
          autoFocus={autoFocus && !atRest}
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
