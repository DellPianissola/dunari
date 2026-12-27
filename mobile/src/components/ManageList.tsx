import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  FONT_SIZE,
  FONTS,
  ICON_SIZE,
  OPACITY,
  SPACING,
  TOUCH_MIN,
  useTheme,
} from '../theme/theme';
import { Button } from './Button';
import { MutedLine } from './Card';
import { FieldLabel } from './FieldLabel';
import { Icon } from './Icon';
import { SheetBody, SheetFooter } from './Sheet';

interface Item {
  id: string;
  name: string;
}

interface Props<T extends Item> {
  texts: { add: string; archived: string; restore: string };
  active: T[];
  archived: T[];
  badge: (item: T) => ReactNode;
  caption?: (item: T) => string;
  refusal: (item: T) => string | null;
  onEdit: (item: T | null) => void;
  onRestore: (item: T) => void;
}

export function ManageList<T extends Item>({
  texts,
  active,
  archived,
  badge,
  caption,
  refusal,
  onEdit,
  onRestore,
}: Props<T>) {
  const { colors } = useTheme();
  const name = (item: T) => (
    <Text numberOfLines={1} style={[styles.name, { color: colors.text }]}>
      {item.name}
    </Text>
  );

  return (
    <>
      <SheetBody>
        <View>
          {active.map((item) => {
            const detail = caption?.(item);
            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityLabel={item.name}
                onPress={() => onEdit(item)}
                style={({ pressed }) => [
                  styles.row,
                  {
                    borderColor: colors.border,
                    opacity: pressed ? OPACITY.pressedRow : 1,
                  },
                ]}
              >
                {badge(item)}
                {detail ? (
                  <View style={styles.texts}>
                    {name(item)}
                    <MutedLine text={detail} />
                  </View>
                ) : (
                  name(item)
                )}
                <Icon
                  name="chevron-right"
                  size={ICON_SIZE.lg}
                  color={colors.muted}
                />
              </Pressable>
            );
          })}
        </View>
        {archived.length > 0 ? (
          <View>
            <FieldLabel heading text={texts.archived} />
            {archived.map((item) => {
              const refused = refusal(item);
              return (
                <View
                  key={item.id}
                  style={[styles.row, { borderColor: colors.border }]}
                >
                  {badge(item)}
                  <View style={styles.texts}>
                    {name(item)}
                    {refused ? <MutedLine text={refused} /> : null}
                  </View>
                  <Button
                    label={texts.restore}
                    accessibilityLabel={`${texts.restore}: ${item.name}`}
                    onPress={() => onRestore(item)}
                    variant="quiet"
                    disabled={refused !== null}
                  />
                </View>
              );
            })}
          </View>
        ) : null}
      </SheetBody>
      <SheetFooter>
        <Button label={texts.add} onPress={() => onEdit(null)} icon="plus" />
      </SheetFooter>
    </>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: TOUCH_MIN + SPACING[4],
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING[3],
    paddingVertical: SPACING[2],
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  texts: {
    flex: 1,
    gap: SPACING[0],
  },
  name: {
    flex: 1,
    fontFamily: FONTS.semibold,
    fontSize: FONT_SIZE.input,
  },
});
