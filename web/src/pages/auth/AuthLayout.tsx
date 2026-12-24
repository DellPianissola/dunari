import type { ReactNode } from 'react';
import { ENTRY_TEXTS } from '@dunari/core/lib/entry';
import { BrandLockup } from '../../components/brand/BrandMark';
import { DuneScene } from '../../components/brand/DuneScene';
import { Release } from '../../components/Release';
import { ThemeSwitch } from '../../components/ThemeSwitch';
import '../entry.css';
import './auth.css';

export function AuthLayout({ children }: { children?: ReactNode }) {
  return (
    <div className="dunari-entry dunari-auth">
      <DuneScene />
      <header className="dunari-entry-bar">
        <BrandLockup />
        <ThemeSwitch />
      </header>
      <div className="dunari-auth-body">
        <section className="dunari-entry-main">
          <h1>{ENTRY_TEXTS.headline}</h1>
          <p className="dunari-entry-lead">{ENTRY_TEXTS.lead}</p>
        </section>
        {children && (
          <main className="dunari-auth-card">
            {children}
            <Release />
          </main>
        )}
      </div>
    </div>
  );
}
