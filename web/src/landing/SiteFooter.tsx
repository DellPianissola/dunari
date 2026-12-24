import { LEGAL_LINKS } from '@dunari/core/lib/legalLinks';
import { SITE_TEXTS } from './texts';

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <nav aria-label={SITE_TEXTS.legal}>
        {Object.values(LEGAL_LINKS).map(({ path, label }) => (
          <a key={path} href={path}>
            {label}
          </a>
        ))}
      </nav>
    </footer>
  );
}
