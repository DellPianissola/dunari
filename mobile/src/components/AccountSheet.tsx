import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useAuth } from '@dunari/core/auth/AuthContext';
import { ACCOUNT_TEXTS, signOutWarning } from '@dunari/core/lib/account';
import { activeCategories } from '@dunari/core/lib/categories';
import { CATEGORY_TEXTS } from '@dunari/core/lib/categoryForms';
import { DELETION_TEXTS } from '@dunari/core/lib/deletion';
import { activeMembers } from '@dunari/core/lib/ledger';
import { LEGAL_LINKS } from '@dunari/core/lib/legalLinks';
import { MEMBER_TEXTS } from '@dunari/core/lib/members';
import { useSpace, useSpaces } from '@dunari/core/sync/SpaceContext';
import { useResize } from '../motion';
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
import {
  Categories,
  categoriesBack,
  type CategoriesView,
  categoriesTitle,
} from './CategoriesPanel';
import { Deletion } from './DeletionPanel';
import {
  Members,
  membersBack,
  MembersInfo,
  type MembersView,
  membersTitle,
} from './MembersPanel';
import { MenuGroup, MenuRow } from './MenuList';
import { Notice } from './Notice';
import { Sheet, SheetBody, SheetFooter } from './Sheet';

const IDENTITY_HEIGHT = TOUCH_MIN * 3 + SPACING[6];

type AccountView =
  | { name: 'home' | 'signOut' | 'delete' }
  | { name: 'categories'; at: CategoriesView }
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
    case 'categories':
      return categoriesTitle(view.at);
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
  onClose: () => void;
}

export function AccountSheet({ visible, onClose }: Props) {
  const { name: theme, colors } = useTheme();
  const { user, signOut, deleteAccount } = useAuth();
  const { pending, space, categories: spaceCategories } = useSpace();
  const { spaces } = useSpaces();
  const [view, setView] = useState<AccountView>(HOME);
  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState(visible);
  const resize = useResize();
  if (visible !== shown) {
    setShown(visible);
    if (visible) setView(HOME);
  }

  const go = (next: AccountView) => {
    resize();
    setView(next);
  };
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
            onView={(at) => go({ name: 'categories', at })}
          />
        );
      case 'members':
        return (
          <Members
            view={view.at}
            onView={(at) => go({ name: 'members', at })}
            onClose={onClose}
          />
        );
      case 'delete':
        return (
          <Deletion
            target="account"
            onDelete={deleteAccount}
            onCancel={() => go(HOME)}
          />
        );
      case 'signOut':
        return signOutPanel;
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
          onPress={() => go(HOME)}
          variant="quiet"
          disabled={busy}
        />
      </SheetFooter>
    </>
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
          onPress={() => go({ name: 'members', at: 'people' })}
        />
        <MenuRow
          label={CATEGORY_TEXTS.open}
          icon="tag-multiple-outline"
          value={String(activeCategories(spaceCategories).length)}
          disabled={busy}
          onPress={() => go({ name: 'categories', at: 'list' })}
        />
        {spaces.length > 1 ? (
          <MenuRow
            label={MEMBER_TEXTS.spaces}
            icon="swap-horizontal"
            value={String(spaces.length)}
            disabled={busy}
            onPress={() => go({ name: 'members', at: 'spaces' })}
          />
        ) : null}
        <MenuRow
          label={MEMBER_TEXTS.join}
          icon="ticket-confirmation-outline"
          disabled={busy}
          onPress={() => go({ name: 'members', at: 'join' })}
        />
      </MenuGroup>
      <MenuGroup>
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
          onPress={warning === null ? leave : () => go({ name: 'signOut' })}
        />
        <MenuRow
          label={DELETION_TEXTS.account.open}
          icon="trash-can-outline"
          tone="negative"
          trailing={null}
          disabled={busy}
          onPress={() => go({ name: 'delete' })}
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
      onBack={back && !busy ? () => go(back) : undefined}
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
