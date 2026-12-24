import { BrandLockup } from '../components/brand/BrandMark';
import { PATHS } from '../routes';
import { SiteAccess } from './SiteAccess';
import { SiteFooter } from './SiteFooter';
import { SITE_TEXTS } from './texts';

export function LegalPage({ html }: { html: string }) {
  return (
    <>
      <header className="site-legal-bar">
        <a href={PATHS.month} aria-label={SITE_TEXTS.back}>
          <BrandLockup />
        </a>
        <SiteAccess />
      </header>
      <main className="site-legal" dangerouslySetInnerHTML={{ __html: html }} />
      <SiteFooter />
    </>
  );
}
