import { type ReactNode, useMemo, useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SCENES } from '../../../brand/scene';
import { APP_TEXTS } from '../texts';
import {
  BORDER_WIDTH,
  FONT_SIZE,
  FONTS,
  ICON_SIZE,
  OPACITY,
  PILL_RADIUS,
  RADIUS,
  SPACING,
  TOUCH_MIN,
  useTheme,
} from '../theme/theme';
import { Icon } from './Icon';
import { KeyboardAvoider } from './KeyboardAvoider';
import { type Layer, LayerContext, type ViewRef } from './layer';
import { Turn } from './Turn';

const MAX_HEIGHT = '90%';

interface Props {
  visible: boolean;
  title: string;
  step?: string;
  aside?: ReactNode;
  onBack?: () => void;
  onClose: () => void;
  children: ReactNode;
}

export function Sheet({
  visible,
  title,
  step = '',
  aside,
  onBack,
  onClose,
  children,
}: Props) {
  const { name, colors } = useTheme();
  const room = useRef<ViewRef>(null);
  const [layer, setLayer] = useState<Layer | null>(null);
  const host = useMemo(() => ({ room, show: setLayer }), []);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={layer?.onDismiss ?? onBack ?? onClose}
    >
      <LayerContext value={host}>
        <View ref={room} collapsable={false} style={styles.room}>
          <KeyboardAvoider
            style={styles.screen}
            accessibilityElementsHidden={layer !== null}
            importantForAccessibility={layer ? 'no-hide-descendants' : 'auto'}
          >
            <Pressable
              accessible={false}
              importantForAccessibility="no"
              onPress={onClose}
              style={[
                styles.scrim,
                { backgroundColor: SCENES[name].duneNearShade },
              ]}
            />
            <View
              accessibilityViewIsModal
              style={[
                styles.card,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.border,
                },
              ]}
            >
              <View style={styles.header}>
                <Turn order={step} style={styles.heading}>
                  {onBack ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={APP_TEXTS.back}
                      onPress={onBack}
                      style={styles.back}
                    >
                      <Icon
                        name="arrow-left"
                        size={ICON_SIZE.xl}
                        color={colors.text}
                      />
                    </Pressable>
                  ) : null}
                  <Text
                    accessibilityRole="header"
                    style={[styles.title, { color: colors.text }]}
                  >
                    {title}
                  </Text>
                  {aside}
                </Turn>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={APP_TEXTS.close}
                  onPress={onClose}
                  style={[
                    styles.close,
                    { backgroundColor: colors.surfaceRaised },
                  ]}
                >
                  <Icon name="close" size={ICON_SIZE.lg} color={colors.text} />
                </Pressable>
              </View>
              <Turn order={step} style={styles.content}>
                {children}
              </Turn>
            </View>
          </KeyboardAvoider>
          {layer?.node}
        </View>
      </LayerContext>
    </Modal>
  );
}

interface BodyProps {
  last?: boolean;
  children: ReactNode;
}

export function SheetBody({ last = false, children }: BodyProps) {
  const insets = useSafeAreaInsets();

  return (
    <ScrollView
      style={styles.body}
      contentContainerStyle={[
        styles.bodyContent,
        last ? { paddingBottom: insets.bottom + SPACING[5] } : null,
      ]}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  );
}

export function SheetFooter({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[styles.footer, { paddingBottom: insets.bottom + SPACING[5] }]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  room: {
    flex: 1,
  },
  screen: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  scrim: {
    ...StyleSheet.absoluteFill,
    opacity: OPACITY.scrim,
  },
  card: {
    maxHeight: MAX_HEIGHT,
    borderTopWidth: BORDER_WIDTH,
    borderTopLeftRadius: RADIUS.card,
    borderTopRightRadius: RADIUS.card,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: SPACING[6],
    paddingRight: SPACING[4],
    paddingTop: SPACING[4],
    paddingBottom: SPACING[2],
  },
  heading: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  back: {
    width: TOUCH_MIN,
    height: TOUCH_MIN,
    marginLeft: -SPACING[4],
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flexShrink: 1,
  },
  title: {
    flexShrink: 1,
    fontFamily: FONTS.semibold,
    fontSize: FONT_SIZE.heading,
  },
  close: {
    width: TOUCH_MIN,
    height: TOUCH_MIN,
    borderRadius: PILL_RADIUS,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flexGrow: 0,
    flexShrink: 1,
  },
  bodyContent: {
    paddingHorizontal: SPACING[6],
    paddingVertical: SPACING[2],
    gap: SPACING[5],
  },
  footer: {
    paddingHorizontal: SPACING[6],
    paddingTop: SPACING[4],
    gap: SPACING[2],
  },
});
