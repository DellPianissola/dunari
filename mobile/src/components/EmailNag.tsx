import { StyleSheet, View } from 'react-native';
import { useEmailNag } from '@dunari/core/auth/useEmailNag';
import { ACCOUNT_TEXTS } from '@dunari/core/lib/account';
import { SPACING } from '../theme/theme';
import { Notice } from './Notice';
import { Rows } from './Rows';

export function EmailNag() {
  const nag = useEmailNag();
  const resend = nag?.resend;

  return (
    <Rows>
      {nag ? (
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
            close={{ label: ACCOUNT_TEXTS.closeNag, onPress: nag.close }}
          />
        </View>
      ) : null}
    </Rows>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: SPACING[5],
    paddingBottom: SPACING[2],
  },
});
