import { StyleSheet, View } from 'react-native';
import { syncNotice, type SyncNoticeKind } from '@dunari/core/lib/screens';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { SPACING } from '../theme/theme';
import type { IconName } from './Icon';
import { Notice } from './Notice';

const LOOKS: Record<
  SyncNoticeKind,
  { tone: 'muted' | 'negative'; icon: IconName }
> = {
  offline: { tone: 'muted', icon: 'cloud-off-outline' },
  failed: { tone: 'negative', icon: 'alert-circle-outline' },
  pending: { tone: 'muted', icon: 'cloud-upload-outline' },
};

export function SyncNotice() {
  const { status, pending } = useSpace();
  const notice = syncNotice({ status, pending });
  if (!notice) return null;

  return (
    <View style={styles.wrap}>
      <Notice text={notice.text} {...LOOKS[notice.kind]} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: SPACING[5],
    paddingBottom: SPACING[2],
  },
});
