import {
  type ReactNode,
  type Ref,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { toggled } from '@dunari/core/lib/lists';
import { mixed } from '../../../brand/contrast';
import { CATEGORY_TINT } from '../../../brand/theme';
import { APP_TEXTS } from '../texts';
import {
  BORDER_WIDTH,
  FONT_SIZE,
  FONTS,
  ICON_SIZE,
  OPACITY,
  RADIUS,
  SPACING,
  TOUCH_MIN,
  useTheme,
} from '../theme/theme';
import { useReducedMotion, useSettle } from '../motion';
import { Chevron } from './Chevron';
import { FieldLabel } from './FieldLabel';
import { Icon, type IconName } from './Icon';
import { useLayerHost, type ViewRef } from './layer';
import { Menu } from './Menu';

export interface SelectOption<T extends string> {
  value: T;
  label: string;
  icon?: IconName;
  tone?: string;
}

interface OptionProps {
  option: SelectOption<string>;
  many: boolean;
  grid: boolean;
  checked: boolean;
  ref?: Ref<ViewRef>;
  onPress: () => void;
}

function Option({ option, many, grid, checked, ref, onPress }: OptionProps) {
  const { colors } = useTheme();
  const tone = option.tone ?? colors.text;

  return (
    <Pressable
      ref={ref}
      accessibilityRole={many ? 'checkbox' : 'radio'}
      accessibilityLabel={option.label}
      accessibilityState={{ checked }}
      onPress={onPress}
      style={({ pressed }) => [
        grid ? styles.cell : styles.option,
        {
          backgroundColor: checked ? colors.surfaceRaised : 'transparent',
          borderColor: checked && grid ? tone : 'transparent',
          opacity: pressed ? OPACITY.pressedRow : 1,
        },
      ]}
    >
      {option.icon && grid ? (
        <Icon name={option.icon} size={ICON_SIZE.xl} color={tone} />
      ) : null}
      {option.icon && !grid ? (
        <View
          style={[
            styles.badge,
            { backgroundColor: mixed(tone, colors.surface, CATEGORY_TINT) },
          ]}
        >
          <Icon name={option.icon} size={ICON_SIZE.md} color={tone} />
        </View>
      ) : null}
      {grid ? null : (
        <>
          <Text
            numberOfLines={1}
            style={[
              styles.optionText,
              {
                color: colors.text,
                fontFamily: checked ? FONTS.semibold : FONTS.medium,
              },
            ]}
          >
            {option.label}
          </Text>
          {checked ? (
            <Icon name="check" size={ICON_SIZE.lg} color={colors.accent} />
          ) : null}
        </>
      )}
    </Pressable>
  );
}

interface FieldProps<T extends string> {
  label: string;
  options: SelectOption<T>[];
  placeholder?: string;
  grid?: boolean;
}

interface DropdownProps<T extends string> extends FieldProps<T> {
  many: boolean;
  chosen: T[];
  onPick: (value: T) => void;
}

function Dropdown<T extends string>({
  label,
  options,
  placeholder = APP_TEXTS.choose,
  grid = false,
  many,
  chosen,
  onPick,
}: DropdownProps<T>) {
  const { colors } = useTheme();
  const { room, show } = useLayerHost();
  const anchor = useRef<ViewRef>(null);
  const landing = useRef<ViewRef>(null);
  const still = useReducedMotion();
  const settle = useSettle();
  const [phase, setPhase] = useState<'closed' | 'open' | 'leaving'>('closed');
  const open = phase === 'open';
  const shown = phase !== 'closed';
  const close = useCallback(
    () => setPhase(still ? 'closed' : 'leaving'),
    [still],
  );
  const gone = useCallback(() => setPhase('closed'), []);
  const picked = options.filter((option) => chosen.includes(option.value));
  const text = picked.map((option) => option.label).join(', ');
  const [first] = picked;
  const start = first ?? options[0];
  const icon = picked.length === 1 ? first.icon : undefined;

  const menu: ReactNode = shown ? (
    <Menu
      label={label}
      many={many}
      anchor={anchor}
      room={room}
      landing={landing}
      leaving={!open}
      onDismiss={close}
      onGone={gone}
    >
      <View style={grid ? styles.grid : undefined}>
        {options.map((option) => (
          <Option
            key={option.value}
            ref={option === start ? landing : undefined}
            option={option}
            many={many}
            grid={grid}
            checked={chosen.includes(option.value)}
            onPress={() => {
              settle();
              onPick(option.value);
              if (!many) close();
            }}
          />
        ))}
      </View>
    </Menu>
  ) : null;

  useEffect(() => {
    if (menu) show({ node: menu, onDismiss: close });
  });
  useEffect(() => (shown ? () => show(null) : undefined), [shown, show]);

  return (
    <View style={styles.field}>
      <FieldLabel text={label} />
      <View ref={anchor} collapsable={false}>
        <Pressable
          accessibilityRole="combobox"
          accessibilityLabel={`${label}: ${text || placeholder}`}
          accessibilityState={{ expanded: open }}
          onPress={() => (open ? close() : setPhase('open'))}
          style={[
            styles.box,
            {
              backgroundColor: colors.surface,
              borderColor: open ? colors.accent : colors.border,
            },
          ]}
        >
          {icon ? (
            <Icon
              name={icon}
              size={ICON_SIZE.lg}
              color={first.tone ?? colors.text}
            />
          ) : null}
          <Text
            numberOfLines={1}
            style={[styles.text, { color: text ? colors.text : colors.muted }]}
          >
            {text || placeholder}
          </Text>
          <Chevron open={open} />
        </Pressable>
      </View>
    </View>
  );
}

interface SelectProps<T extends string> extends FieldProps<T> {
  value: T | null;
  onChange: (value: T) => void;
}

export function Select<T extends string>({
  value,
  onChange,
  ...field
}: SelectProps<T>) {
  return (
    <Dropdown
      {...field}
      many={false}
      chosen={value === null ? [] : [value]}
      onPick={onChange}
    />
  );
}

interface SelectManyProps<T extends string> extends FieldProps<T> {
  values: T[];
  onChange: (values: T[]) => void;
}

export function SelectMany<T extends string>({
  values,
  onChange,
  ...field
}: SelectManyProps<T>) {
  return (
    <Dropdown
      {...field}
      many
      chosen={values}
      onPick={(value) => onChange(toggled(values, value))}
    />
  );
}

const styles = StyleSheet.create({
  field: {
    gap: SPACING[1],
  },
  box: {
    minHeight: TOUCH_MIN + SPACING[0],
    paddingLeft: SPACING[4],
    paddingRight: SPACING[2],
    borderWidth: BORDER_WIDTH,
    borderRadius: RADIUS.control,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING[2],
  },
  text: {
    flex: 1,
    fontFamily: FONTS.medium,
    fontSize: FONT_SIZE.input,
  },
  option: {
    minHeight: TOUCH_MIN,
    paddingHorizontal: SPACING[2],
    borderRadius: RADIUS.control,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING[3],
  },
  badge: {
    width: SPACING[8],
    height: SPACING[8],
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionText: {
    flex: 1,
    fontSize: FONT_SIZE.input,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  cell: {
    width: TOUCH_MIN,
    height: TOUCH_MIN,
    borderWidth: BORDER_WIDTH,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
