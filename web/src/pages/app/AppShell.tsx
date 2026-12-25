import { type CSSProperties, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  IconCalendarMonth,
  IconChartBar,
  IconList,
  IconTarget,
  type Icon,
} from '@tabler/icons-react';
import {
  inYear,
  monthOf,
  type YearMonth,
  yearOf,
} from '@dunari/core/lib/month';
import {
  SCREEN_TEXTS,
  type ScreenKey,
  SCREENS,
} from '@dunari/core/lib/screens';
import { IMPORT_TEXTS } from '@dunari/core/lib/sheetImport';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { BrandLockup } from '../../components/brand/BrandMark';
import { CategoriesModal } from '../../components/CategoriesModal';
import { Targeted, useEntryTarget } from '../../components/entryTarget';
import { MembersModal } from '../../components/MembersModal';
import { isPlainClick, navigate, SCREEN_PATHS, screenAt } from '../../routes';
import { webConfig } from '../../runtime';
import { ICON_SIZE } from '../../theme';
import { AccountMenu } from './AccountMenu';
import { EmailNag } from './EmailNag';
import { EntriesPage } from './EntriesPage';
import { GoalsPage } from './GoalsPage';
import { LedgerFilterProvider } from '@dunari/core/sync/ledgerFilter';
import { MonthPage } from './MonthPage';
import { SyncNotice } from './SyncNotice';
import { useLeaveGuard } from './useLeaveGuard';
import { YearPage } from './YearPage';

type ImportModalType =
  typeof import('../../components/ImportModal').ImportModal;

const ICONS: Record<ScreenKey, Icon> = {
  month: IconCalendarMonth,
  entries: IconList,
  year: IconChartBar,
  goals: IconTarget,
};
const ICON_STROKE = 1.6;

export function AppShell({ path }: { path: string }) {
  const { space, status, pending } = useSpace();
  const screen = screenAt(path);
  const [month, setMonth] = useState<YearMonth>(() => monthOf(new Date()));
  const year = yearOf(month);
  const importing = useEntryTarget<never>();
  const [ImportModal, setImportModal] = useState<ImportModalType | null>(null);
  const categories = useEntryTarget<never>();
  const members = useEntryTarget<never>();
  useLeaveGuard(pending > 0);

  async function openImport() {
    try {
      const loaded = await import('../../components/ImportModal');
      flushSync(() => setImportModal(() => loaded.ImportModal));
      importing.open();
    } catch {
      webConfig.notify(IMPORT_TEXTS.title, SCREEN_TEXTS.openFailed);
    }
  }

  return (
    <div className="dunari-app">
      <aside className="dunari-sidebar">
        <BrandLockup size={ICON_SIZE.mark} />
        <nav
          aria-label={SCREEN_TEXTS.mainNav}
          style={
            {
              '--nav-index': SCREENS.findIndex(({ key }) => key === screen),
              '--nav-count': SCREENS.length,
            } as CSSProperties
          }
        >
          {SCREENS.map(({ key, label }) => {
            const ScreenIcon = ICONS[key];
            return (
              <a
                key={key}
                href={SCREEN_PATHS[key]}
                aria-current={screen === key ? 'page' : undefined}
                onClick={(event) => {
                  if (!isPlainClick(event)) return;
                  event.preventDefault();
                  navigate(SCREEN_PATHS[key]);
                }}
              >
                <ScreenIcon
                  aria-hidden
                  size={ICON_SIZE.lg}
                  stroke={ICON_STROKE}
                />
                <span>{label}</span>
              </a>
            );
          })}
        </nav>
        <div className="dunari-sidebar-foot">
          <SyncNotice status={status} pending={pending} />
          <AccountMenu
            spaceName={space.name}
            pending={pending}
            onImport={() => void openImport()}
            onCategories={() => categories.open()}
            onMembers={() => members.open()}
          />
        </div>
      </aside>
      <main className="dunari-main">
        <EmailNag />
        <LedgerFilterProvider>
          {screen === 'month' && <MonthPage month={month} onMonth={setMonth} />}
          {screen === 'entries' && (
            <EntriesPage month={month} onMonth={setMonth} />
          )}
          {screen === 'year' && (
            <YearPage
              year={year}
              onYear={(next) => setMonth(inYear(month, next))}
              onOpenMonth={(next) => {
                setMonth(next);
                navigate(SCREEN_PATHS.month);
              }}
            />
          )}
          {screen === 'goals' && <GoalsPage month={month} onMonth={setMonth} />}
        </LedgerFilterProvider>
      </main>
      {ImportModal && (
        <Targeted target={importing}>
          {({ opened }) => (
            <ImportModal opened={opened} onClose={importing.close} />
          )}
        </Targeted>
      )}
      <Targeted target={categories}>
        {({ opened }) => (
          <CategoriesModal opened={opened} onClose={categories.close} />
        )}
      </Targeted>
      <Targeted target={members}>
        {({ opened }) => (
          <MembersModal opened={opened} onClose={members.close} />
        )}
      </Targeted>
    </div>
  );
}
