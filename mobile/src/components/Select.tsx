import {
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { toggled } from '@dunari/core/lib/lists';
import { APP_TEXTS } from '../texts';
import {
  BORDER_WIDTH,
  FONT_SIZE,
  FONTS,
  ICON_SIZE,
  RADIUS,
  SPACING,
  TOUCH_MIN,
  useTheme,
} from '../theme/theme';
import { useReducedMotion } from '../motion';
import { Chevron } from './Chevron';
import { FieldLabel } from './FieldLabel';
import { Icon } from './Icon';
import { useLayerHost, type ViewRef } from './layer';
import { Menu } from './Menu';
import { Option, type SelectOption } from './Option';

export const DAY_COLUMNS = 7;

interface FieldProps<T extends string> {
  label: string;
  options: SelectOption<T>[];
  placeholder?: string;
  grid?: boolean;
  columns?: number;
  none?: SelectOption<T>;
  shortcut?: SelectOption<T>;
  bare?: boolean;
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
  columns,
  none,
  shortcut,
  bare = false,
  many,
  chosen,
  onPick,
}: DropdownProps<T>) {
  const { colors } = useTheme();
  const { room, show } = useLayerHost();
  const anchor = useRef<ViewRef>(null);
  const landing = useRef<ViewRef>(null);
  const still = useReducedMotion();
  const [phase, setPhase] = useState<'closed' | 'open' | 'leaving'>('closed');
  const open = phase === 'open';
  const shown = phase !== 'closed';
  const close = useCallback(
    () => setPhase(still ? 'closed' : 'leaving'),
    [still],
  );
  const gone = useCallback(() => setPhase('closed'), []);
  const cells = grid || columns !== undefined;
  const above = [none, shortcut].filter((option) => option !== undefined);
  const all = none ? [none, ...options] : options;
  const picked = all.filter((option) => chosen.includes(option.value));
  const text = picked.map((option) => option.label).join(', ');
  const [first] = picked;
  const start = first ?? all[0];
  const choice = (option: SelectOption<T>, asCell: boolean, asPill = false) => (
    <Option
      key={option.value}
      ref={option === start ? landing : undefined}
      option={option}
      many={many}
      grid={asCell}
      pill={asPill}
      checked={chosen.includes(option.value)}
      onPress={() => {
        const again = none && !many && chosen.includes(option.value);
        onPick(again ? none.value : option.value);
        if (!many) close();
      }}
    />
  );
  const icon = picked.length === 1 ? first.icon : undefined;

  const menu: ReactNode = shown ? (
    <Menu
      label={label}
      many={many}
      anchor={anchor}
      room={room}
      landing={landing}
      leaving={!open}
      minWidth={
        columns === undefined ? undefined : TOUCH_MIN * columns + SPACING[4]
      }
      onDismiss={close}
      onGone={gone}
    >
      {cells && above.length > 0 ? (
        <View
          style={[
            styles.above,
            columns === undefined ? undefined : { width: TOUCH_MIN * columns },
          ]}
        >
          {above.map((option) => choice(option, false, true))}
        </View>
      ) : (
        above.map((option) => choice(option, false))
      )}
      <View
        style={[
          cells ? styles.grid : undefined,
          columns === undefined
            ? undefined
            : [styles.columns, { width: TOUCH_MIN * columns }],
        ]}
      >
        {options.map((option) => choice(option, cells))}
      </View>
    </Menu>
  ) : null;

  useEffect(() => {
    if (menu) show({ node: menu, onDismiss: close });
  });
  useEffect(() => (shown ? () => show(null) : undefined), [shown, show]);

  return (
    <View style={styles.field}>
      {bare ? null : <FieldLabel text={label} />}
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
  above: {
    alignSelf: 'center',
    flexDirection: 'row',
    gap: SPACING[2],
    marginBottom: SPACING[2],
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  columns: {
    alignSelf: 'center',
    justifyContent: 'flex-start',
  },
});
