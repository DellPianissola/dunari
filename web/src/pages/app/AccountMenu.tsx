import { useState } from 'react';
import { Button, Menu, Modal } from '@mantine/core';
import {
  IconFileImport,
  IconCrown,
  IconHelp,
  IconLogout,
  IconShieldLock,
  IconSparkles,
  IconCreditCard,
  IconTags,
  IconTrash,
  IconUsers,
} from '@tabler/icons-react';
import { useAuth } from '@dunari/core/auth/AuthContext';
import {
  ACCOUNT_TEXTS,
  initials,
  signOutWarning,
} from '@dunari/core/lib/account';
import { ASSISTANT_TEXTS } from '@dunari/core/lib/assistantChat';
import { CATEGORY_TEXTS } from '@dunari/core/lib/categoryForms';
import { DELETION_TEXTS } from '@dunari/core/lib/deletion';
import { LEGAL_LINKS } from '@dunari/core/lib/legalLinks';
import { MEMBER_TEXTS } from '@dunari/core/lib/members';
import { PAYMENT_TEXTS } from '@dunari/core/lib/paymentMethods';
import { PLAN_TEXTS } from '@dunari/core/lib/plans';
import { IMPORT_TEXTS } from '@dunari/core/lib/sheetImport';
import { TOUR_TEXTS } from '@dunari/core/lib/tour';
import { DeletionForm } from '../../components/DeletionForm';
import { Release } from '../../components/Release';
import { ThemeSwitch } from '../../components/ThemeSwitch';
import { tourTarget } from '../../components/Tour';
import { ICON_SIZE } from '../../theme';

const MENU_WIDTH = 240;

export function AccountMenu({
  spaceName,
  pending,
  onImport,
  onCategories,
  onPaymentMethods,
  onMembers,
  onTour,
  onAssistant,
  onPlan,
}: {
  spaceName: string;
  pending: number;
  onImport(): void;
  onCategories(): void;
  onPaymentMethods(): void;
  onMembers(): void;
  onTour(): void;
  onAssistant?: () => void;
  onPlan(): void;
}) {
  const { user, signOut, deleteAccount } = useAuth();
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const name = user?.name ?? '';
  const warning = signOutWarning(pending);

  return (
    <>
      <Menu position="top-start" width={MENU_WIDTH} shadow="lg">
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
          <Menu.Label>{user?.email}</Menu.Label>
          <div className="dunari-menu-theme">
            <ThemeSwitch />
          </div>
          <Menu.Divider />
          <Menu.Item
            leftSection={<IconUsers aria-hidden size={ICON_SIZE.sm} />}
            onClick={onMembers}
          >
            {MEMBER_TEXTS.open}
          </Menu.Item>
          <Menu.Item
            leftSection={<IconTags aria-hidden size={ICON_SIZE.sm} />}
            onClick={onCategories}
          >
            {CATEGORY_TEXTS.open}
          </Menu.Item>
          <Menu.Item
            leftSection={<IconCreditCard aria-hidden size={ICON_SIZE.sm} />}
            onClick={onPaymentMethods}
          >
            {PAYMENT_TEXTS.open}
          </Menu.Item>
          <Menu.Item
            leftSection={<IconFileImport aria-hidden size={ICON_SIZE.sm} />}
            onClick={onImport}
          >
            {IMPORT_TEXTS.open}
          </Menu.Item>
          {onAssistant && (
            <Menu.Item
              leftSection={<IconSparkles aria-hidden size={ICON_SIZE.sm} />}
              onClick={onAssistant}
            >
              {ASSISTANT_TEXTS.title}
            </Menu.Item>
          )}
          <Menu.Item
            leftSection={<IconCrown aria-hidden size={ICON_SIZE.sm} />}
            onClick={onPlan}
          >
            {PLAN_TEXTS.title}
          </Menu.Item>
          <Menu.Item
            leftSection={<IconHelp aria-hidden size={ICON_SIZE.sm} />}
            onClick={onTour}
          >
            {TOUR_TEXTS.open}
          </Menu.Item>
          <Menu.Item
            leftSection={<IconLogout aria-hidden size={ICON_SIZE.sm} />}
            onClick={() => (warning ? setConfirming(true) : void signOut())}
          >
            {ACCOUNT_TEXTS.signOut}
          </Menu.Item>
          <Menu.Divider />
          <Menu.Item
            component="a"
            href={LEGAL_LINKS.privacy.path}
            target="_blank"
            leftSection={<IconShieldLock aria-hidden size={ICON_SIZE.sm} />}
          >
            {LEGAL_LINKS.privacy.label}
          </Menu.Item>
          <Menu.Item
            color="red"
            leftSection={<IconTrash aria-hidden size={ICON_SIZE.sm} />}
            onClick={() => setDeleting(true)}
          >
            {DELETION_TEXTS.account.open}
          </Menu.Item>
          <Menu.Divider />
          <Release />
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
