import { useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text } from 'react-native';
import { SCREEN_TEXTS } from '@dunari/core/lib/screens';
import {
  FONT_SIZE,
  FONTS,
  ICON_SIZE,
  lineHeight,
  OPACITY,
  SPACING,
  TOUCH_MIN,
  useTheme,
} from '../theme/theme';
import { Icon } from './Icon';
import { Sheet, SheetBody } from './Sheet';

export function InfoButton({ about, text }: { about: string; text: string }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const show = () => {
    Keyboard.dismiss();
    setOpen(true);
  };

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${SCREEN_TEXTS.info}: ${about}`}
        onPress={show}
        style={({ pressed }) => [
          styles.button,
          { opacity: pressed ? OPACITY.pressedRow : 1 },
        ]}
      >
        <Icon
          name="information-outline"
          size={ICON_SIZE.md}
          color={colors.muted}
        />
      </Pressable>
      <Sheet visible={open} title={about} onClose={() => setOpen(false)}>
        <SheetBody last>
          <Text style={[styles.text, { color: colors.text }]}>{text}</Text>
        </SheetBody>
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  button: {
    width: TOUCH_MIN,
    height: TOUCH_MIN,
    marginVertical: -SPACING[4],
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    fontFamily: FONTS.regular,
    fontSize: FONT_SIZE.input,
    lineHeight: lineHeight(FONT_SIZE.input),
  },
});
