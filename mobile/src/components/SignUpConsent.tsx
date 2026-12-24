import { StyleSheet, Text } from 'react-native';
import { LEGAL_LINKS, SIGN_UP_CONSENT } from '@dunari/core/lib/legalLinks';
import { FONT_SIZE, FONTS, useTheme } from '../theme/theme';
import { openWebPage, webPageAvailable } from '../webPages';

function PageLink({ label, path }: { label: string; path: string }) {
  const { colors } = useTheme();
  if (!webPageAvailable) return label;
  return (
    <Text
      accessibilityRole="link"
      onPress={() => openWebPage(path)}
      style={[styles.link, { color: colors.text }]}
    >
      {label}
    </Text>
  );
}

export function SignUpConsent() {
  const { colors } = useTheme();
  return (
    <Text style={[styles.text, { color: colors.muted }]}>
      {SIGN_UP_CONSENT.before}
      <PageLink label={SIGN_UP_CONSENT.terms} path={LEGAL_LINKS.terms.path} />
      {SIGN_UP_CONSENT.between}
      <PageLink
        label={SIGN_UP_CONSENT.privacy}
        path={LEGAL_LINKS.privacy.path}
      />
      {SIGN_UP_CONSENT.after}
    </Text>
  );
}

const styles = StyleSheet.create({
  text: {
    fontFamily: FONTS.regular,
    fontSize: FONT_SIZE.small,
  },
  link: {
    textDecorationLine: 'underline',
  },
});
