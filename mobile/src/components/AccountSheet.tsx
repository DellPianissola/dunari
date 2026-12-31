import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { SubscriptionView } from '@dunari/core/api/subscription';
import { useAuth } from '@dunari/core/auth/AuthContext';
import { ACCOUNT_TEXTS, signOutWarning } from '@dunari/core/lib/account';
import { activeCategories } from '@dunari/core/lib/categories';
import { CATEGORY_TEXTS } from '@dunari/core/lib/categoryForms';
import { DELETION_TEXTS } from '@dunari/core/lib/deletion';
import { activeMembers } from '@dunari/core/lib/ledger';
import { LEGAL_LINKS } from '@dunari/core/lib/legalLinks';
import { MEMBER_TEXTS } from '@dunari/core/lib/members';
import { activeMethods, PAYMENT_TEXTS } from '@dunari/core/lib/paymentMethods';
import { PLAN_TEXTS, planStatus } from '@dunari/core/lib/plans';
import { useSpace, useSpaces } from '@dunari/core/sync/SpaceContext';
import { SCENES } from '../../../brand/scene';
import { APP_TEXTS } from '../texts';
import { openWebPage, webPageAvailable } from '../webPages';
import {
  BORDER_WIDTH,
  FONT_SIZE,
  FONTS,
  RADIUS,
  SPACING,
  TOUCH_MIN,
  useTheme,
} from '../theme/theme';
import { AppVersion } from './AppVersion';
import { Avatar } from './Avatar';
import { DuneScene } from './brand/DuneScene';
import { Button } from './Button';
import { MutedLine } from './Card';
import {
  Categories,
  categoriesBack,
  type CategoriesView,
  categoriesTitle,
} from './CategoriesPanel';
import { Deletion } from './DeletionPanel';
import { FieldLabel } from './FieldLabel';
import {
  Members,
  membersBack,
  MembersInfo,
  type MembersView,
  membersTitle,
} from './MembersPanel';
import { MenuGroup, MenuRow } from './MenuList';
import {
  PaymentMethods,
  paymentMethodsBack,
  type PaymentMethodsView,
  paymentMethodsTitle,
} from './PaymentMethodsPanel';
import { Notice } from './Notice';
import { Sheet, SheetBody, SheetFooter } from './Sheet';

const IDENTITY_HEIGHT = TOUCH_MIN * 3 + SPACING[6];

type AccountView =
  | { name: 'home' | 'signOut' | 'delete' | 'plan' }
  | { name: 'categories'; at: CategoriesView }
  | { name: 'paymentMethods'; at: PaymentMethodsView }
  | { name: 'members'; at: MembersView };

const HOME: AccountView = { name: 'home' };

function titleOf(view: AccountView): string {
  switch (view.name) {
    case 'home':
      return APP_TEXTS.account;
    case 'signOut':
      return ACCOUNT_TEXTS.signOutUnsentTitle;
    case 'delete':
      return DELETION_TEXTS.account.title;
    case 'plan':
      return PLAN_TEXTS.title;
    case 'categories':
      return categoriesTitle(view.at);
    case 'paymentMethods':
      return paymentMethodsTitle(view.at);
    case 'members':
      return membersTitle(view.at);
  }
}

function backOf(view: AccountView): AccountView | null {
  if (view.name === 'home') return null;
  if (view.name === 'categories') {
    const at = categoriesBack(view.at);
    return at ? { name: 'categories', at } : HOME;
  }
  if (view.name === 'paymentMethods') {
    const at = paymentMethodsBack(view.at);
    return at ? { name: 'paymentMethods', at } : HOME;
  }
  if (view.name === 'members') {
    const at = membersBack(view.at);
    return at ? { name: 'members', at } : HOME;
  }
  return HOME;
}

function depthOf(view: AccountView): number {
  const back = backOf(view);
  return back ? depthOf(back) + 1 : 0;
}

interface Props {
  visible: boolean;
  subscription: SubscriptionView | null;
  onClose: () => void;
}

export function AccountSheet({ visible, subscription, onClose }: Props) {
  const { name: theme, colors } = useTheme();
  const { user, signOut, deleteAccount } = useAuth();
  const {
    pending,
    space,
    categories: spaceCategories,
    paymentMethods,
  } = useSpace();
  const { spaces } = useSpaces();
  const status = subscription ? planStatus(subscription) : null;
  const plan = status?.paying ? status : null;
  const [view, setView] = useState<AccountView>(HOME);
  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState(visible);
  if (visible !== shown) {
    setShown(visible);
    if (visible) setView(HOME);
  }

  const back = backOf(view);
  const warning = signOutWarning(pending);
  if (view.name === 'signOut' && !warning && !busy) setView(HOME);
  const leave = () => {
    setBusy(true);
    void signOut().finally(() => setBusy(false));
  };

  const panel = () => {
    switch (view.name) {
      case 'categories':
        return (
          <Categories
            view={view.at}
            onView={(at) => setView({ name: 'categories', at })}
          />
        );
      case 'paymentMethods':
        return (
          <PaymentMethods
            view={view.at}
            onView={(at) => setView({ name: 'paymentMethods', at })}
          />
        );
      case 'members':
        return (
          <Members
            view={view.at}
            onView={(at) => setView({ name: 'members', at })}
            onClose={onClose}
          />
        );
      case 'delete':
        return (
          <Deletion
            target="account"
            onDelete={deleteAccount}
            onCancel={() => setView(HOME)}
          />
        );
      case 'signOut':
        return signOutPanel;
      case 'plan':
        return planPanel;
      case 'home':
        return home;
    }
  };

  const signOutPanel = (
    <>
      <SheetBody>
        {warning ? (
          <Notice text={warning} tone="negative" icon="alert-circle-outline" />
        ) : null}
      </SheetBody>
      <SheetFooter>
        <Button
          label={ACCOUNT_TEXTS.signOutAnyway}
          onPress={leave}
          variant="danger"
          icon="logout"
          busy={busy}
        />
        <Button
          label={ACCOUNT_TEXTS.cancel}
          onPress={() => setView(HOME)}
          variant="quiet"
          disabled={busy}
        />
      </SheetFooter>
    </>
  );

  const planPanel = (
    <SheetBody last>
      <FieldLabel heading text={plan?.planName ?? ''} />
      {plan?.status ? <MutedLine text={plan.status} /> : null}
    </SheetBody>
  );

  const home = (
    <SheetBody last>
      <View
        style={[
          styles.identity,
          {
            backgroundColor: SCENES[theme].skyTop,
            borderColor: colors.border,
          },
        ]}
      >
        <DuneScene theme={theme} style={styles.dunes} />
        <Avatar person={user?.name ?? ''} large />
        <View style={styles.texts}>
          <Text numberOfLines={1} style={[styles.name, { color: colors.text }]}>
            {user?.name}
          </Text>
          <Text
            numberOfLines={1}
            style={[styles.email, { color: colors.muted }]}
          >
            {user?.email}
          </Text>
        </View>
      </View>
      <MenuGroup title={space.name}>
        <MenuRow
          label={MEMBER_TEXTS.open}
          icon="account-multiple-outline"
          value={String(activeMembers(space.members).length)}
          disabled={busy}
          onPress={() => setView({ name: 'members', at: 'people' })}
        />
        <MenuRow
          label={CATEGORY_TEXTS.open}
          icon="tag-multiple-outline"
          value={String(activeCategories(spaceCategories).length)}
          disabled={busy}
          onPress={() => setView({ name: 'categories', at: 'list' })}
        />
        <MenuRow
          label={PAYMENT_TEXTS.open}
          icon="credit-card-outline"
          value={String(activeMethods(paymentMethods).length)}
          disabled={busy}
          onPress={() => setView({ name: 'paymentMethods', at: 'list' })}
        />
        {spaces.length > 1 ? (
          <MenuRow
            label={MEMBER_TEXTS.spaces}
            icon="swap-horizontal"
            value={String(spaces.length)}
            disabled={busy}
            onPress={() => setView({ name: 'members', at: 'spaces' })}
          />
        ) : null}
        <MenuRow
          label={MEMBER_TEXTS.join}
          icon="ticket-confirmation-outline"
          disabled={busy}
          onPress={() => setView({ name: 'members', at: 'join' })}
        />
      </MenuGroup>
      <MenuGroup>
        {plan ? (
          <MenuRow
            label={PLAN_TEXTS.title}
            icon="crown-outline"
            tone="muted"
            value={plan.planName}
            disabled={busy}
            onPress={() => setView({ name: 'plan' })}
          />
        ) : null}
        {webPageAvailable ? (
          <MenuRow
            label={LEGAL_LINKS.privacy.label}
            icon="shield-lock-outline"
            tone="muted"
            trailing="open-in-new"
            disabled={busy}
            onPress={() => openWebPage(LEGAL_LINKS.privacy.path)}
          />
        ) : null}
        <MenuRow
          label={ACCOUNT_TEXTS.signOut}
          icon="logout"
          tone="muted"
          trailing={null}
          busy={busy}
          onPress={
            warning === null ? leave : () => setView({ name: 'signOut' })
          }
        />
        <MenuRow
          label={DELETION_TEXTS.account.open}
          icon="trash-can-outline"
          tone="negative"
          trailing={null}
          disabled={busy}
          onPress={() => setView({ name: 'delete' })}
        />
      </MenuGroup>
      <AppVersion />
    </SheetBody>
  );

  return (
    <Sheet
      visible={visible}
      title={titleOf(view)}
      step={String(depthOf(view))}
      aside={view.name === 'members' ? <MembersInfo view={view.at} /> : null}
      onBack={back && !busy ? () => setView(back) : undefined}
      onClose={onClose}
    >
      {panel()}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  identity: {
    minHeight: IDENTITY_HEIGHT,
    padding: SPACING[5],
    borderWidth: BORDER_WIDTH,
    borderRadius: RADIUS.card,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING[4],
  },
  dunes: {
    height: '100%',
    bottom: -SPACING[8],
  },
  texts: {
    flex: 1,
    gap: SPACING[0],
  },
  name: {
    fontFamily: FONTS.semibold,
    fontSize: FONT_SIZE.title,
  },
  email: {
    fontFamily: FONTS.regular,
    fontSize: FONT_SIZE.label,
  },
});
