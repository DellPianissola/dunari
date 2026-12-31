import { IconEye, IconEyeOff } from '@tabler/icons-react';
import { SCREEN_TEXTS } from '@dunari/core/lib/screens';
import {
  toggleHiddenValues,
  useHiddenValues,
} from '@dunari/core/sync/hiddenValues';
import { ICON_SIZE } from '../theme';

export function HideValues() {
  const hidden = useHiddenValues();
  const Eye = hidden ? IconEyeOff : IconEye;
  return (
    <button
      type="button"
      className="dunari-info"
      aria-label={SCREEN_TEXTS.hideValues}
      aria-pressed={hidden}
      onClick={toggleHiddenValues}
    >
      <Eye aria-hidden size={ICON_SIZE.md} />
    </button>
  );
}
