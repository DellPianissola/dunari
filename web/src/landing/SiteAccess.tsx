import { IconMoon, IconSun } from '@tabler/icons-react';
import { PATHS } from '../routes';
import { ICON_SIZE } from '../theme';
import { SITE_TEXTS } from './texts';

export function SiteAccess() {
  return (
    <div className="site-access">
      <button
        type="button"
        className="site-theme"
        aria-label={SITE_TEXTS.darkTheme}
        title={SITE_TEXTS.switchTheme}
        hidden
      >
        <IconSun aria-hidden size={ICON_SIZE.md} />
        <IconMoon aria-hidden size={ICON_SIZE.md} />
      </button>
      <a className="site-link" href={PATHS.signIn}>
        {SITE_TEXTS.signIn}
      </a>
    </div>
  );
}
