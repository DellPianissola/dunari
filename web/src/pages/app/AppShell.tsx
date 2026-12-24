import { type CSSProperties, useState } from 'react';
import {
  IconCalendarMonth,
  IconChartBar,
  IconList,
  IconTarget,
  type Icon,
} from '@tabler/icons-react';
import {
  addMonths,
  monthOf,
  type YearMonth,
  yearOf,
} from '@dunari/core/lib/month';
import {
  SCREEN_TEXTS,
  type ScreenKey,
  SCREENS,
} from '@dunari/core/lib/screens';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { BrandLockup } from '../../components/brand/BrandMark';
import { CategoriesModal } from '../../components/CategoriesModal';
import { ImportModal } from '../../components/ImportModal';
import { MembersModal } from '../../components/MembersModal';
import { isPlainClick, navigate, SCREEN_PATHS, screenAt } from '../../routes';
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
import './app.css';
import './tools.css';

const ICONS: Record<ScreenKey, Icon> = {
  month: IconCalendarMonth,
  entries: IconList,
  year: IconChartBar,
  goals: IconTarget,
};
const ICON_STROKE = 1.6;
const MONTHS_IN_YEAR = 12;

export function AppShell({ path }: { path: string }) {
  const { space, status, pending } = useSpace();
  const screen = screenAt(path);
  const [month, setMonth] = useState<YearMonth>(() => monthOf(new Date()));
  const year = yearOf(month);
  const [importing, setImporting] = useState(false);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [membersOpen, setMembersOpen] = useState(false);
  useLeaveGuard(pending > 0);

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
            onImport={() => setImporting(true)}
            onCategories={() => setCategoriesOpen(true)}
            onMembers={() => setMembersOpen(true)}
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
              onYear={(next) =>
                setMonth(addMonths(month, (next - year) * MONTHS_IN_YEAR))
              }
              onOpenMonth={(next) => {
                setMonth(next);
                navigate(SCREEN_PATHS.month);
              }}
            />
          )}
          {screen === 'goals' && <GoalsPage month={month} onMonth={setMonth} />}
        </LedgerFilterProvider>
      </main>
      <ImportModal opened={importing} onClose={() => setImporting(false)} />
      <CategoriesModal
        opened={categoriesOpen}
        onClose={() => setCategoriesOpen(false)}
      />
      <MembersModal
        opened={membersOpen}
        onClose={() => setMembersOpen(false)}
      />
    </div>
  );
}
