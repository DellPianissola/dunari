import { type CSSProperties, useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  IconCalendarMonth,
  IconChartBar,
  IconHelp,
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
import { useTour } from '@dunari/core/auth/useTour';
import { ASSISTANT_TEXTS } from '@dunari/core/lib/assistantChat';
import { paidCheckoutReturn } from '@dunari/core/lib/plans';
import { IMPORT_TEXTS } from '@dunari/core/lib/sheetImport';
import { TOUR_TEXTS } from '@dunari/core/lib/tour';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { useAssistant } from '@dunari/core/sync/useAssistant';
import { AssistantModal } from '../../components/AssistantModal';
import { Traveler } from '../../components/Traveler';
import { BrandLockup } from '../../components/brand/BrandMark';
import { CategoriesModal } from '../../components/CategoriesModal';
import { PaymentMethodsModal } from '../../components/PaymentMethodsModal';
import { PlanModal } from '../../components/PlanModal';
import { forgetCheckoutReturn } from '../../paymentTab';
import { Targeted, useEntryTarget } from '../../components/entryTarget';
import { MembersModal } from '../../components/MembersModal';
import { Tour, tourTarget } from '../../components/Tour';
import { takeInvite } from '../../invite';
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
const GUIDE_SIZE = 64;

export function AppShell({ path }: { path: string }) {
  const { space, status, pending } = useSpace();
  const screen = screenAt(path);
  const [month, setMonth] = useState<YearMonth>(() => monthOf(new Date()));
  const year = yearOf(month);
  const importing = useEntryTarget<never>();
  const [ImportModal, setImportModal] = useState<ImportModalType | null>(null);
  const categories = useEntryTarget<never>();
  const paymentMethods = useEntryTarget<never>();
  const members = useEntryTarget<string>();
  const tour = useTour();
  const assistant = useAssistant();
  const chat = useEntryTarget<never>();
  const plan = useEntryTarget<'guide'>();
  const guided = assistant.status?.allowed || assistant.status?.requested;
  const openGuide = guided ? () => chat.open() : () => plan.open('guide');
  const guide = assistant.status ? openGuide : undefined;
  useLeaveGuard(pending > 0);

  useEffect(() => {
    if (paidCheckoutReturn(window.location.search)) plan.open();
    else forgetCheckoutReturn();
  }, [plan]);

  useEffect(() => {
    const invite = takeInvite();
    if (invite) members.open(invite);
  }, [members]);

  function startTour() {
    navigate(SCREEN_PATHS.month);
    tour.start();
  }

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
        <div className="dunari-sidebar-head">
          <BrandLockup size={ICON_SIZE.mark} />
          <button
            type="button"
            className="dunari-info"
            aria-label={TOUR_TEXTS.open}
            onClick={startTour}
          >
            <IconHelp aria-hidden size={ICON_SIZE.md} />
          </button>
        </div>
        <nav
          aria-label={SCREEN_TEXTS.mainNav}
          {...tourTarget('screens')}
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
          {guide && (
            <button
              type="button"
              className="dunari-guide"
              aria-label={ASSISTANT_TEXTS.open}
              onClick={guide}
            >
              <Traveler size={GUIDE_SIZE} />
              <span className="dunari-chat-speech">
                {ASSISTANT_TEXTS.hello}
              </span>
            </button>
          )}
          <SyncNotice status={status} pending={pending} />
          <AccountMenu
            spaceName={space.name}
            pending={pending}
            onImport={() => void openImport()}
            onCategories={() => categories.open()}
            onPaymentMethods={() => paymentMethods.open()}
            onMembers={() => members.open()}
            onTour={startTour}
            onAssistant={guide}
            onPlan={() => plan.open()}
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
      <Targeted target={chat}>
        {({ opened }) => (
          <AssistantModal
            opened={opened}
            assistant={assistant}
            onClose={chat.close}
          />
        )}
      </Targeted>
      <Targeted target={plan}>
        {({ opened, item }) => (
          <PlanModal
            opened={opened}
            guideOff={item === 'guide'}
            onPaid={assistant.refresh}
            onClose={() => {
              plan.close();
              assistant.refresh();
            }}
          />
        )}
      </Targeted>
      <Targeted target={categories}>
        {({ opened }) => (
          <CategoriesModal opened={opened} onClose={categories.close} />
        )}
      </Targeted>
      <Targeted target={paymentMethods}>
        {({ opened }) => (
          <PaymentMethodsModal opened={opened} onClose={paymentMethods.close} />
        )}
      </Targeted>
      <Targeted target={members}>
        {({ opened, item }) => (
          <>
            <MembersModal
              opened={opened}
              invite={item}
              onClose={members.close}
            />
            <Tour
              open={tour.open && screen === 'month' && !opened}
              onClose={tour.finish}
            />
          </>
        )}
      </Targeted>
    </div>
  );
}
