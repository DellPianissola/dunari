import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useAuth } from '@dunari/core/auth/AuthContext';
import { ACCOUNT_TEXTS, signOutWarning } from '@dunari/core/lib/account';
import { CATEGORY_TEXTS } from '@dunari/core/lib/categoryForms';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { APP_TEXTS } from '../texts';
import { FONT_SIZE, FONTS, SPACING, useTheme } from '../theme/theme';
import { Button } from './Button';
import {
  Categories,
  type CategoriesView,
  categoriesTitle,
} from './CategoriesPanel';
import { Notice } from './Notice';
import { Sheet, SheetFooter } from './Sheet';

interface Props {
  visible: boolean;
  onClose: () => void;
}

export function AccountSheet({ visible, onClose }: Props) {
  const { colors } = useTheme();
  const { user, signOut } = useAuth();
  const { pending } = useSpace();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [categories, setCategories] = useState<CategoriesView | null>(null);
  const warning = signOutWarning(pending);
  const asking = confirming && warning !== null;

  const close = () => {
    setConfirming(false);
    setCategories(null);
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
