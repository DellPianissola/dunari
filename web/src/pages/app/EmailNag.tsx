import { CloseButton } from '@mantine/core';
import { NoticeSlot } from '../../components/NoticeSlot';
import { useEmailNag } from '@dunari/core/auth/useEmailNag';
import { ACCOUNT_TEXTS } from '@dunari/core/lib/account';

export function EmailNag() {
  const nag = useEmailNag();
  return (
    <NoticeSlot>
      {nag && (
        <p
          role="status"
          className="dunari-nag"
          data-failed={nag.failed || undefined}
        >
          {nag.text}
          {nag.resend && (
            <button
              type="button"
              className="dunari-link"
              disabled={nag.busy}
              onClick={nag.resend}
            >
              {ACCOUNT_TEXTS.resend}
            </button>
          )}
          <CloseButton
            size="sm"
            aria-label={ACCOUNT_TEXTS.closeNag}
            onClick={nag.close}
          />
        </p>
      )}
    </NoticeSlot>
  );
}
