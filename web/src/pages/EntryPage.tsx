import { ENTRY_TEXTS } from '@dunari/core/lib/entry';
import { BrandLockup } from '../components/brand/BrandMark';
import { DuneScene } from '../components/brand/DuneScene';
import { ThemeSwitch } from '../components/ThemeSwitch';
import './entry.css';

export function EntryPage() {
  return (
    <div className="dunari-entry">
      <DuneScene />
      <header className="dunari-entry-bar">
        <BrandLockup />
        <ThemeSwitch />
      </header>
      <main className="dunari-entry-main">
        <h1>{ENTRY_TEXTS.headline}</h1>
        <p className="dunari-entry-lead">{ENTRY_TEXTS.lead}</p>
        <p className="dunari-entry-status">{ENTRY_TEXTS.status}</p>
      </main>
    </div>
  );
}
