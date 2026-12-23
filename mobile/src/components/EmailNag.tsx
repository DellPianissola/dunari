import { StyleSheet, View } from 'react-native';
import { useEmailNag } from '@dunari/core/auth/useEmailNag';
import { ACCOUNT_TEXTS } from '@dunari/core/lib/account';
import { SPACING } from '../theme/theme';
import { Notice } from './Notice';

export function EmailNag() {
  const nag = useEmailNag();
  if (!nag) return null;
  const { resend } = nag;

  return (
    <View style={styles.wrap}>
      <Notice
        text={nag.text}
        tone={nag.failed ? 'negative' : 'muted'}
        icon={nag.failed ? 'alert-circle-outline' : 'email-outline'}
        action={
          resend && {
            label: ACCOUNT_TEXTS.resend,
            onPress: resend,
            disabled: nag.busy,
          }
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: SPACING[5],
    paddingBottom: SPACING[2],
  },
});
