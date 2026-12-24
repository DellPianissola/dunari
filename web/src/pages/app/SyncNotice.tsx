import { IconCloudOff, IconCloudUp, type Icon } from '@tabler/icons-react';
import { syncNotice, type SyncNoticeKind } from '@dunari/core/lib/screens';
import type { SyncStatus } from '@dunari/core/sync/spaceStore';
import { NoticeSlot } from '../../components/NoticeSlot';
import { ICON_SIZE } from '../../theme';

const ICONS: Record<SyncNoticeKind, Icon> = {
  offline: IconCloudOff,
  failed: IconCloudOff,
  pending: IconCloudUp,
};

export function SyncNotice(sync: { status: SyncStatus; pending: number }) {
  const notice = syncNotice(sync);
  const NoticeIcon = notice && ICONS[notice.kind];
  return (
    <NoticeSlot>
      {notice && NoticeIcon && (
        <p role="status" className="dunari-sync" data-kind={notice.kind}>
          <NoticeIcon aria-hidden size={ICON_SIZE.sm} />
          {notice.text}
        </p>
      )}
    </NoticeSlot>
  );
}
