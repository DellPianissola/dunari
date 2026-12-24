import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ENTRY_TEXTS } from '@dunari/core/lib/entry';
import { LEGAL_LINKS } from '@dunari/core/lib/legalLinks';
import identity from '../../../brand/app-identity.json';
import { FONT_STACK, brandVariables } from '../theme';
import { Landing } from '../landing/Landing';
import { LegalPage } from '../landing/LegalPage';
import { SCHEME_ATTRIBUTE, SCHEME_KEY } from '../landing/theme';
import { SESSION_HINT } from '../sessionHint';

const SHARE_IMAGE = '/share.png';

export interface SiteSettings {
  controller?: string;
  contactEmail?: string;
  publicUrl?: string;
}

export const LEGAL_FILES: Record<string, string> = Object.fromEntries(
  Object.values(LEGAL_LINKS).map(({ path }) => [
    `${path}.html`,
    `${path.slice(1)}.html`,
  ]),
);

const LEGAL_TITLES: Record<string, string> = Object.fromEntries(
  Object.values(LEGAL_LINKS).map(({ path, label }) => [`${path}.html`, label]),
);

const markup = (node: ReactNode) =>
  renderToStaticMarkup(<div className="site">{node}</div>);

const escaped = (text: string) =>
  renderToStaticMarkup(<>{text}</>).replaceAll('$', '$$$$');

export function fillLegal(html: string, settings: SiteSettings): string {
  return html
    .replaceAll(
      '{{CONTROLLER}}',
      escaped(settings.controller || '[responsável a definir]'),
    )
    .replaceAll(
      '{{CONTACT_EMAIL}}',
      escaped(settings.contactEmail || '[e-mail de contato a definir]'),
    );
}

const rules = (variables: Record<string, string>) =>
  Object.entries(variables)
    .map(([name, value]) => `${name}:${value}`)
    .join(';');

function themeStyle(): string {
  const { variables, light, dark } = brandVariables();
  const night = `color-scheme:dark;${rules(dark)}`;
  return [
    `:root{--dunari-font-text:${FONT_STACK};color-scheme:light;${rules({ ...variables, ...light })}}`,
    `:root[${SCHEME_ATTRIBUTE}='dark']{${night}}`,
    `@media (prefers-color-scheme:dark){:root:not([${SCHEME_ATTRIBUTE}]){${night}}}`,
    `.site .site-night{color-scheme:dark;${rules(dark)}}`,
    'html[data-session] #landing{display:none}',
  ].join('');
}

function earlyScript(landing: boolean): string {
  const session = landing
    ? `if(localStorage.getItem('${SESSION_HINT}'))root.dataset.session='';`
    : '';
  return `try{var root=document.documentElement;var scheme=localStorage.getItem('${SCHEME_KEY}');if(scheme==='light'||scheme==='dark')root.setAttribute('${SCHEME_ATTRIBUTE}',scheme);${session}}catch(e){}`;
}

function Head({
  title,
  description,
  path,
  settings,
}: {
  title: string;
  description: string;
  path: string;
  settings: SiteSettings;
}) {
  const base = settings.publicUrl?.replace(/\/+$/, '');
  return (
    <>
      <title>{title}</title>
      <meta name="description" content={description} />
      <meta property="og:type" content="website" />
      <meta property="og:locale" content="pt_BR" />
      <meta property="og:site_name" content={identity.name} />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      {base && (
        <>
          <link rel="canonical" href={`${base}${path}`} />
          <meta property="og:url" content={`${base}${path}`} />
          <meta property="og:image" content={`${base}${SHARE_IMAGE}`} />
          <meta name="twitter:card" content="summary_large_image" />
        </>
      )}
      <style dangerouslySetInnerHTML={{ __html: themeStyle() }} />
      <script dangerouslySetInnerHTML={{ __html: earlyScript(path === '/') }} />
    </>
  );
}

export interface RenderedPage {
  head: string;
  body: string;
}

export function renderPage(
  file: string,
  legalHtml: string | null,
  settings: SiteSettings,
): RenderedPage {
  const legal = legalHtml !== null;
  const title = legal
    ? `${LEGAL_TITLES[file]} · ${identity.name}`
    : `${identity.name}: ${ENTRY_TEXTS.headline}`;
  return {
    head: renderToStaticMarkup(
      <Head
        title={title}
        description={ENTRY_TEXTS.lead}
        path={legal ? file.replace(/\.html$/, '') : '/'}
        settings={settings}
      />,
    ),
    body: markup(
      legal ? <LegalPage html={fillLegal(legalHtml, settings)} /> : <Landing />,
    ),
  };
}
