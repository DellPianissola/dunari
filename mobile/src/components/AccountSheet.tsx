import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useAuth } from '@dunari/core/auth/AuthContext';
import { ACCOUNT_TEXTS, signOutWarning } from '@dunari/core/lib/account';
import { CATEGORY_TEXTS } from '@dunari/core/lib/categoryForms';
import { DELETION_TEXTS } from '@dunari/core/lib/deletion';
import { LEGAL_LINKS } from '@dunari/core/lib/legalLinks';
import { MEMBER_TEXTS } from '@dunari/core/lib/members';
import { useSpace, useSpaces } from '@dunari/core/sync/SpaceContext';
import { APP_TEXTS } from '../texts';
import { openWebPage, webPageAvailable } from '../webPages';
import { FONT_SIZE, FONTS, SPACING, useTheme } from '../theme/theme';
import { Button } from './Button';
import {
  Categories,
  type CategoriesView,
  categoriesTitle,
} from './CategoriesPanel';
import { Deletion } from './DeletionPanel';
import { Members, type MembersView, membersTitle } from './MembersPanel';
import { Notice } from './Notice';
import { Sheet, SheetFooter } from './Sheet';

interface Props {
  visible: boolean;
  onClose: () => void;
}

export function AccountSheet({ visible, onClose }: Props) {
  const { colors } = useTheme();
  const { user, signOut, deleteAccount } = useAuth();
  const { pending } = useSpace();
  const { spaces } = useSpaces();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [categories, setCategories] = useState<CategoriesView | null>(null);
  const [members, setMembers] = useState<MembersView | null>(null);
  const [deleting, setDeleting] = useState(false);
  const warning = signOutWarning(pending);
  const asking = confirming && warning !== null;

  const close = () => {
    setConfirming(false);
    setCategories(null);
    setMembers(null);
    setDeleting(false);
    onClose();
  };
  const leave = () => {
    setBusy(true);
    void signOut().finally(() => setBusy(false));
  };

  if (categories) {
    return (
      <Sheet
        visible={visible}
        title={categoriesTitle(categories)}
        onClose={close}
      >
        <Categories view={categories} onView={setCategories} />
      </Sheet>
    );
  }

  if (members) {
    return (
      <Sheet visible={visible} title={membersTitle(members)} onClose={close}>
        <Members view={members} onView={setMembers} onClose={close} />
      </Sheet>
    );
  }

  if (deleting) {
    return (
      <Sheet
        visible={visible}
        title={DELETION_TEXTS.account.title}
        onClose={close}
      >
        <Deletion
          target="account"
          onDelete={deleteAccount}
          onCancel={() => setDeleting(false)}
        />
      </Sheet>
    );
  }

  return (
    <Sheet
      visible={visible}
      title={asking ? ACCOUNT_TEXTS.signOutUnsentTitle : APP_TEXTS.account}
      onClose={close}
    >
      <View style={styles.identity}>
        <Text style={[styles.name, { color: colors.text }]}>{user?.name}</Text>
        <Text style={[styles.email, { color: colors.muted }]}>
          {user?.email}
        </Text>
        {asking ? (
          <View style={styles.warning}>
            <Notice
              text={warning}
              tone="negative"
              icon="alert-circle-outline"
            />
          </View>
        ) : null}
      </View>
      <SheetFooter>
        {asking ? (
          <>
            <Button
              label={ACCOUNT_TEXTS.signOutAnyway}
              onPress={leave}
              variant="danger"
              icon="logout"
              busy={busy}
            />
            <Button
              label={ACCOUNT_TEXTS.cancel}
              onPress={() => setConfirming(false)}
              variant="quiet"
              disabled={busy}
            />
          </>
        ) : (
          <>
            <Button
              label={MEMBER_TEXTS.open}
              onPress={() => setMembers('people')}
              variant="quiet"
              icon="account-multiple-outline"
              disabled={busy}
            />
            <Button
              label={MEMBER_TEXTS.join}
              onPress={() => setMembers('join')}
              variant="quiet"
              icon="account-arrow-right-outline"
              disabled={busy}
            />
            {spaces.length > 1 ? (
              <Button
                label={MEMBER_TEXTS.spaces}
                onPress={() => setMembers('spaces')}
                variant="quiet"
                icon="swap-horizontal"
                disabled={busy}
              />
            ) : null}
            <Button
              label={CATEGORY_TEXTS.open}
              onPress={() => setCategories('list')}
              variant="quiet"
              icon="tag-multiple-outline"
              disabled={busy}
            />
            <Button
              label={ACCOUNT_TEXTS.signOut}
              onPress={warning === null ? leave : () => setConfirming(true)}
              variant="quiet"
              icon="logout"
              busy={busy}
            />
            {webPageAvailable ? (
              <Button
                label={LEGAL_LINKS.privacy.label}
                onPress={() => openWebPage(LEGAL_LINKS.privacy.path)}
                variant="quiet"
                icon="shield-lock-outline"
                disabled={busy}
              />
            ) : null}
            <Button
              label={DELETION_TEXTS.account.open}
              onPress={() => setDeleting(true)}
              variant="quiet"
              icon="trash-can-outline"
              disabled={busy}
            />
          </>
        )}
      </SheetFooter>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  identity: {
    paddingHorizontal: SPACING[6],
    paddingVertical: SPACING[2],
    gap: SPACING[0],
  },
  name: {
    fontFamily: FONTS.semibold,
    fontSize: FONT_SIZE.title,
  },
  email: {
    fontFamily: FONTS.regular,
    fontSize: FONT_SIZE.body,
  },
  warning: {
    marginTop: SPACING[4],
  },
});
