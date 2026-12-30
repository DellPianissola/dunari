import type { ReactNode } from 'react';
import { ENTRY_TEXTS } from '@dunari/core/lib/entry';
import { BrandLockup, BrandMark } from '../components/brand/BrandMark';
import { DuneScene } from '../components/brand/DuneScene';
import { PATHS } from '../routes';
import { SiteAccess } from './SiteAccess';
import { SiteFooter } from './SiteFooter';
import {
  GuideSample,
  InstallmentsSample,
  MonthSample,
  SharedSample,
  StatementSample,
  YearSample,
} from './Samples';
import { CHAPTERS, type ChapterKey, SITE_TEXTS } from './texts';

const CLOSING_MARK = 220;

function Chapter({
  name,
  night,
  children,
}: {
  name: ChapterKey;
  night?: boolean;
  children?: ReactNode;
}) {
  const chapter = CHAPTERS[name];
  const { id, title, text } = chapter;
  return (
    <section
      id={id}
      data-chapter={name}
      className={night ? 'site-chapter site-night' : 'site-chapter'}
    >
      <div className="site-chapter-text">
        {'note' in chapter && <p className="site-note">{chapter.note}</p>}
        <h2>{title}</h2>
        <p>{text}</p>
        {name === 'start' && (
          <div className="site-actions">
            <SignUp />
          </div>
        )}
      </div>
      {children}
    </section>
  );
}

function SignUp() {
  return (
    <a className="site-button" href={PATHS.signUp}>
      {SITE_TEXTS.signUp}
    </a>
  );
}

export function Landing() {
  return (
    <>
      <div className="site-journey">
        <div className="site-stage">
          <canvas className="site-canvas" aria-hidden />
          <header className="site-bar">
            <a href="#inicio" aria-label={SITE_TEXTS.back}>
              <BrandLockup />
            </a>
            <nav className="site-route" aria-label={SITE_TEXTS.chapters}>
              {Object.values(CHAPTERS).map(({ id, label }) => (
                <a key={id} href={`#${id}`}>
                  {label}
                </a>
              ))}
            </nav>
            <SiteAccess />
          </header>
          <main className="site-world">
            <section id="inicio" data-chapter="hero" className="site-hero">
              <DuneScene />
              <div className="site-hero-text">
                <h1>{ENTRY_TEXTS.headline}</h1>
                <p>{ENTRY_TEXTS.lead}</p>
                <div className="site-actions">
                  <SignUp />
                  <a className="site-link" href={`#${CHAPTERS.month.id}`}>
                    {SITE_TEXTS.cross}
                    <svg aria-hidden viewBox="0 0 28 12" width="28" height="12">
                      <path d="M0 6h26M21 1l5 5-5 5" />
                    </svg>
                  </a>
                </div>
              </div>
            </section>
            <Chapter name="month">
              <MonthSample />
            </Chapter>
            <Chapter name="statement">
              <StatementSample />
            </Chapter>
            <Chapter name="installments" night>
              <InstallmentsSample />
            </Chapter>
            <Chapter name="year" night>
              <YearSample />
            </Chapter>
            <Chapter name="guide" night>
              <GuideSample />
            </Chapter>
            <Chapter name="together" night>
              <SharedSample />
            </Chapter>
            <Chapter name="start">
              <div className="site-closing-mark">
                <BrandMark size={CLOSING_MARK} />
              </div>
            </Chapter>
          </main>
        </div>
      </div>
      <SiteFooter />
    </>
  );
}
