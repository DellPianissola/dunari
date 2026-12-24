import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DuneBackdrop } from '../components/brand/DuneBackdrop';
import { Lockup } from '../components/brand/Lockup';
import { Button } from '../components/Button';
import {
  BORDER_WIDTH,
  FONT_SIZE,
  FONTS,
  lineHeight,
  RADIUS,
  SPACING,
  useTheme,
} from '../theme/theme';

interface Action {
  label: string;
  onPress: () => void;
}

interface Props {
  title: string;
  lead?: string;
  action: Action;
  secondary?: Action;
}

export function StatusScreen({ title, lead, action, secondary }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <DuneBackdrop>
      <View style={[styles.content, { paddingTop: insets.top + SPACING[6] }]}>
        <Lockup />
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text
            accessibilityRole="header"
            style={[styles.title, { color: colors.text }]}
          >
            {title}
          </Text>
          {lead ? (
            <Text style={[styles.lead, { color: colors.muted }]}>{lead}</Text>
          ) : null}
          <Button label={action.label} onPress={action.onPress} />
          {secondary ? (
            <Button
              label={secondary.label}
              onPress={secondary.onPress}
              variant="quiet"
            />
          ) : null}
        </View>
      </View>
    </DuneBackdrop>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: SPACING[7],
  },
  card: {
    marginTop: SPACING[8],
    padding: SPACING[6],
    gap: SPACING[4],
    borderWidth: BORDER_WIDTH,
    borderRadius: RADIUS.card,
  },
  title: {
    fontFamily: FONTS.semibold,
    fontSize: FONT_SIZE.heading,
  },
  lead: {
    fontFamily: FONTS.regular,
    fontSize: FONT_SIZE.body,
    lineHeight: lineHeight(FONT_SIZE.body),
  },
});
