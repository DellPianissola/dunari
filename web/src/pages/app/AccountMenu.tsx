import { type ReactNode, useState } from 'react';
import { Button, Menu, Modal } from '@mantine/core';
import {
  type Icon,
  IconChevronRight,
  IconExternalLink,
  IconFileImport,
  IconCrown,
  IconHelp,
  IconLogout,
  IconPalette,
  IconShieldLock,
  IconCreditCard,
  IconTags,
  IconUsers,
} from '@tabler/icons-react';
import { useAuth } from '@dunari/core/auth/AuthContext';
import {
  ACCOUNT_TEXTS,
  initials,
  signOutWarning,
} from '@dunari/core/lib/account';
import { activeCategories } from '@dunari/core/lib/categories';
import { CATEGORY_TEXTS } from '@dunari/core/lib/categoryForms';
import { DELETION_TEXTS } from '@dunari/core/lib/deletion';
import { LEGAL_LINKS } from '@dunari/core/lib/legalLinks';
import { activeMembers } from '@dunari/core/lib/ledger';
import { MEMBER_TEXTS } from '@dunari/core/lib/members';
import { activeMethods, PAYMENT_TEXTS } from '@dunari/core/lib/paymentMethods';
import { PLAN_TEXTS } from '@dunari/core/lib/plans';
import { SCREEN_TEXTS } from '@dunari/core/lib/screens';
import { IMPORT_TEXTS } from '@dunari/core/lib/sheetImport';
import { TOUR_TEXTS } from '@dunari/core/lib/tour';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { DuneScene } from '../../components/brand/DuneScene';
import { DeletionForm } from '../../components/DeletionForm';
import { Release } from '../../components/Release';
import { ThemeSwitch } from '../../components/ThemeSwitch';
import { tourTarget } from '../../components/Tour';
import { ICON_SIZE } from '../../theme';

const MENU_WIDTH = 320;

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <Menu.Label>{title}</Menu.Label>
      <div className="dunari-menu-card">{children}</div>
    </>
  );
}

function Row({
  icon: RowIcon,
  label,
  value,
  quiet = false,
  trailing: Trailing = IconChevronRight,
  href,
  onClick,
}: {
  icon: Icon;
  label: string;
  value?: number;
  quiet?: boolean;
  trailing?: Icon | null;
  href?: string;
  onClick?: () => void;
}) {
  const parts = {
    className: 'dunari-menu-row',
    'data-quiet': quiet || undefined,
    leftSection: (
      <span className="dunari-menu-badge">
        <RowIcon aria-hidden size={ICON_SIZE.md} />
      </span>
    ),
    rightSection: (
      <span aria-hidden className="dunari-menu-aside">
        {value !== undefined && <small>{value}</small>}
        {Trailing && <Trailing size={ICON_SIZE.sm} />}
      </span>
    ),
  };
  return href ? (
    <Menu.Item component="a" href={href} target="_blank" {...parts}>
      {label}
    </Menu.Item>
  ) : (
    <Menu.Item onClick={onClick} {...parts}>
      {label}
    </Menu.Item>
  );
}

export function AccountMenu({
  spaceName,
  pending,
  onImport,
  onCategories,
  onPaymentMethods,
  onMembers,
  onTour,
  onPlan,
}: {
  spaceName: string;
  pending: number;
  onImport(): void;
  onCategories(): void;
  onPaymentMethods(): void;
  onMembers(): void;
  onTour(): void;
  onPlan(): void;
}) {
  const { user, signOut, deleteAccount } = useAuth();
  const { space, categories, paymentMethods } = useSpace();
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const name = user?.name ?? '';
  const warning = signOutWarning(pending);

  return (
    <>
      <Menu
        position="top-start"
        width={MENU_WIDTH}
        shadow="lg"
        classNames={{ dropdown: 'dunari-menu' }}
      >
        <Menu.Target>
          <button
            type="button"
            className="dunari-account"
            aria-label={`${spaceName}, ${name}`}
            {...tourTarget('account')}
          >
            <span aria-hidden className="dunari-avatar">
              {initials(name)}
            </span>
            <span className="dunari-account-text">
              <strong>{spaceName}</strong>
              <small>{name}</small>
            </span>
          </button>
        </Menu.Target>
        <Menu.Dropdown>
          <div className="dunari-menu-identity">
            <DuneScene />
            <span aria-hidden className="dunari-avatar">
              {initials(name)}
            </span>
            <span className="dunari-account-text">
              <strong>{name}</strong>
              <small>{user?.email}</small>
            </span>
          </div>
          <Group title={spaceName}>
            <Row
              icon={IconUsers}
              label={MEMBER_TEXTS.open}
              value={activeMembers(space.members).length}
              onClick={onMembers}
            />
            <Row
              icon={IconTags}
              label={CATEGORY_TEXTS.open}
              value={activeCategories(categories).length}
              onClick={onCategories}
            />
            <Row
              icon={IconCreditCard}
              label={PAYMENT_TEXTS.open}
              value={activeMethods(paymentMethods).length}
              onClick={onPaymentMethods}
            />
            <Row
              icon={IconFileImport}
              label={IMPORT_TEXTS.open}
              onClick={onImport}
            />
          </Group>
          <Group title={ACCOUNT_TEXTS.account}>
            <div className="dunari-menu-theme">
              <span className="dunari-menu-badge">
                <IconPalette aria-hidden size={ICON_SIZE.md} />
              </span>
              <span>{SCREEN_TEXTS.theme}</span>
              <ThemeSwitch />
            </div>
            <Row
              quiet
              icon={IconCrown}
              label={PLAN_TEXTS.title}
              onClick={onPlan}
            />
            <Row
              quiet
              icon={IconLogout}
              label={ACCOUNT_TEXTS.signOut}
              trailing={null}
              onClick={() => (warning ? setConfirming(true) : void signOut())}
            />
          </Group>
          <Group title={ACCOUNT_TEXTS.help}>
            <Row
              quiet
              icon={IconHelp}
              label={TOUR_TEXTS.open}
              onClick={onTour}
            />
            <Row
              quiet
              icon={IconShieldLock}
              label={LEGAL_LINKS.privacy.label}
              trailing={IconExternalLink}
              href={LEGAL_LINKS.privacy.path}
            />
          </Group>
          <div className="dunari-menu-foot">
            <Release />
            <Menu.Item
              className="dunari-menu-quiet"
              onClick={() => setDeleting(true)}
            >
              {DELETION_TEXTS.account.open}
            </Menu.Item>
          </div>
        </Menu.Dropdown>
      </Menu>
      <Modal
        opened={confirming && warning !== null}
        onClose={() => setConfirming(false)}
        title={ACCOUNT_TEXTS.signOutUnsentTitle}
        centered
      >
        <p className="dunari-confirm-text">{warning}</p>
        <div className="dunari-modal-footer">
          <Button variant="default" onClick={() => setConfirming(false)}>
            {ACCOUNT_TEXTS.cancel}
          </Button>
          <Button color="red" onClick={() => void signOut()}>
            {ACCOUNT_TEXTS.signOutAnyway}
          </Button>
        </div>
      </Modal>
      <Modal
        opened={deleting}
        onClose={() => setDeleting(false)}
        title={DELETION_TEXTS.account.title}
        centered
      >
        <DeletionForm
          target="account"
          onDelete={deleteAccount}
          onCancel={() => setDeleting(false)}
        />
      </Modal>
    </>
  );
}
