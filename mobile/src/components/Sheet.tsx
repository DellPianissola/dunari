import {
  type ReactNode,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Animated,
  type LayoutChangeEvent,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SCENES } from '../../../brand/scene';
import { MOTION } from '../../../brand/theme';
import { EASE_OUT, useGlide, useReducedMotion, useRuns } from '../motion';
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
import { Flow } from './Flow';
import { Icon } from './Icon';
import { KeyboardAvoider } from './KeyboardAvoider';
import { type Layer, LayerContext, type ViewRef } from './layer';
import { placeOf } from './rowPlaces';
import { Turn } from './Turn';

const MAX_HEIGHT = '90%';

export const SHEET_CARD_ID = 'sheet-card';
export const SHEET_GAP_ID = 'sheet-gap';

function useRise(visible: boolean) {
  const still = useReducedMotion();
  const [mounted, setMounted] = useState(visible);
  const [height, setHeight] = useState(0);
  const laid = height > 0;
  if (visible && !mounted) setMounted(true);
  if (!visible && mounted && still) setMounted(false);
  if (!mounted && laid) setHeight(0);

  const progress = useGlide(visible ? 1 : 0, {
    from: 0,
    seen: laid || !visible,
    duration: visible ? MOTION.duration.slow : MOTION.duration.base,
    onEnd: () => {
      if (!visible) setMounted(false);
    },
  });

  return {
    mounted,
    height,
    onLayout: (event: LayoutChangeEvent) =>
      setHeight(event.nativeEvent.layout.height),
    scrim: {
      opacity: progress.interpolate({
        inputRange: [0, 1],
        outputRange: [0, OPACITY.scrim],
      }),
    },
    card: {
      opacity: laid || still ? 1 : 0,
      transform: [
        {
          translateY: progress.interpolate({
            inputRange: [0, 1],
            outputRange: [height, 0],
          }),
        },
      ],
    },
  };
}

function useResizing(step: string, height: number) {
  const still = useReducedMotion();
  const card = useRef<ViewRef>(null);
  const [runs, run] = useRuns<{ by: number }>(EASE_OUT);

  const follow = useEffectEvent(() => {
    if (still || height === 0 || !card.current) return;
    const by = placeOf(card.current).height - height;
    if (by !== 0) run({ by });
  });
  useLayoutEffect(() => {
    follow();
  }, [step]);

  return {
    card,
    shifts: runs.map(({ progress, by }) => ({
      translateY: progress.interpolate({
        inputRange: [0, 1],
        outputRange: [by, 0],
      }),
    })),
    gap: runs.reduce((total, { by }) => total + Math.max(0, -by), 0),
  };
}

interface Props {
  visible: boolean;
  title: string;
  step?: string;
  aside?: ReactNode;
  onBack?: () => void;
  onClose: () => void;
  children: ReactNode;
}

type Content = Pick<Props, 'title' | 'step' | 'aside' | 'onBack' | 'children'>;

function useHeld(visible: boolean, content: Content): Content {
  const [held, setHeld] = useState(content);
  const { title, step, aside, onBack, children } = content;
  const changed =
    held.title !== title ||
    held.step !== step ||
    held.aside !== aside ||
    held.onBack !== onBack ||
    held.children !== children;
  if (visible && changed) setHeld(content);
  return visible ? content : held;
}

export function Sheet({ visible, onClose, ...content }: Props) {
  const {
    title,
    step = '',
    aside,
    onBack,
    children,
  } = useHeld(visible, content);
  const { name, colors } = useTheme();
  const rise = useRise(visible);
  const { card, shifts, gap } = useResizing(step, rise.height);
  const room = useRef<ViewRef>(null);
  const [layer, setLayer] = useState<Layer | null>(null);
  const dismiss = layer?.onDismiss ?? onBack ?? onClose;
  const host = useMemo(() => ({ room, show: setLayer }), []);

  return (
    <Modal
      visible={rise.mounted}
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={visible ? dismiss : undefined}
    >
      <LayerContext value={host}>
        <View
          ref={room}
          collapsable={false}
          pointerEvents={visible ? 'auto' : 'none'}
          style={styles.room}
        >
          <KeyboardAvoider
            style={styles.screen}
            accessibilityElementsHidden={layer !== null}
            importantForAccessibility={layer ? 'no-hide-descendants' : 'auto'}
          >
            <Animated.View
              style={[
                StyleSheet.absoluteFill,
                { backgroundColor: SCENES[name].duneNearShade },
                rise.scrim,
              ]}
            >
              <Pressable
                accessible={false}
                importantForAccessibility="no"
                onPress={onClose}
                style={styles.scrim}
              />
            </Animated.View>
            <Animated.View
              ref={card}
              testID={SHEET_CARD_ID}
              collapsable={false}
              accessibilityViewIsModal
              onLayout={rise.onLayout}
              style={[
                styles.card,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.border,
                },
                rise.card,
                { transform: [...rise.card.transform, ...shifts] },
              ]}
            >
              {gap > 0 ? (
                <View
                  testID={SHEET_GAP_ID}
                  style={[
                    styles.gap,
                    { height: gap, backgroundColor: colors.background },
                  ]}
                />
              ) : null}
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
              <Turn whole order={step} style={styles.content}>
                {children}
              </Turn>
            </Animated.View>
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
      <View style={styles.flow}>
        <Flow>{children}</Flow>
      </View>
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
    flex: 1,
  },
  card: {
    maxHeight: MAX_HEIGHT,
    borderTopWidth: BORDER_WIDTH,
    borderTopLeftRadius: RADIUS.card,
    borderTopRightRadius: RADIUS.card,
  },
  gap: {
    position: 'absolute',
    top: '100%',
    left: 0,
    right: 0,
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
    overflow: 'hidden',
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
  },
  flow: {
    gap: SPACING[5],
  },
  footer: {
    paddingHorizontal: SPACING[6],
    paddingTop: SPACING[4],
    gap: SPACING[2],
  },
});
