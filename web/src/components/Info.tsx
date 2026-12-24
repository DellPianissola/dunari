import { Popover } from '@mantine/core';
import { IconInfoCircle } from '@tabler/icons-react';
import { SCREEN_TEXTS } from '@dunari/core/lib/screens';
import { ICON_SIZE } from '../theme';

export function Info({ about, text }: { about: string; text: string }) {
  return (
    <Popover width="min(20rem, 90vw)" position="bottom-start">
      <Popover.Target>
        <button
          type="button"
          className="dunari-info"
          aria-label={`${SCREEN_TEXTS.info}: ${about}`}
        >
          <IconInfoCircle aria-hidden size={ICON_SIZE.md} />
        </button>
      </Popover.Target>
      <Popover.Dropdown>
        <p className="dunari-info-text">{text}</p>
      </Popover.Dropdown>
    </Popover>
  );
}
