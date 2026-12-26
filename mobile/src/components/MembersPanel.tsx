import { type ReactNode, useEffect, useState } from 'react';
import { Share, StyleSheet, Text, View } from 'react-native';
import type { CreatedInvite, InviteView } from '@dunari/contracts/spaces';
import {
  createInvite,
  deleteSpace,
  endMembership,
  listInvites,
  redeemInvite,
  revokeInvite,
  transferOwnership,
} from '@dunari/core/api/spaces';
import { useRequest } from '@dunari/core/api/useRequest';
import { useAuth } from '@dunari/core/auth/AuthContext';
import { DELETION_TEXTS } from '@dunari/core/lib/deletion';
import {
  inviteExpiry,
  isFullSpace,
  isOwner,
  leaveRefusal,
  MEMBER_TEXTS,
  type MemberRow,
  memberRows,
  normalizeInviteCode,
  writtenCode,
  unsentHold,
} from '@dunari/core/lib/members';
import { coreConfig } from '@dunari/core/runtime';
import { useSpace, useSpaces } from '@dunari/core/sync/SpaceContext';
import { FONT_SIZE, FONTS, SPACING, TOUCH_MIN, useTheme } from '../theme/theme';
import { Button } from './Button';
import { MutedLine } from './Card';
import { Deletion } from './DeletionPanel';
import { FieldLabel } from './FieldLabel';
import { Flow } from './Flow';
import type { IconName } from './Icon';
import { InfoButton } from './InfoButton';
import { Notice } from './Notice';
import { SheetBody, SheetFooter } from './Sheet';
import { TextField } from './TextField';

export type MembersView = 'people' | 'invite' | 'join' | 'spaces' | 'delete';

const TITLES: Record<MembersView, string> = {
  people: MEMBER_TEXTS.open,
  invite: MEMBER_TEXTS.invite,
  join: MEMBER_TEXTS.join,
  spaces: MEMBER_TEXTS.spaces,
  delete: DELETION_TEXTS.space.title,
};

export function membersTitle(view: MembersView): string {
  return TITLES[view];
}

export function membersBack(view: MembersView): MembersView | null {
  return view === 'invite' || view === 'delete' ? 'people' : null;
}

export function MembersInfo({ view }: { view: MembersView }) {
  if (view === 'invite') {
    return <InfoButton about={TITLES.invite} text={MEMBER_TEXTS.inviteLead} />;
  }
  if (view !== 'people') return null;
  return <InfoButton about={TITLES.people} text={MEMBER_TEXTS.lead} />;
}

type Action = 'transfer' | 'remove' | 'leave';

const ACTIONS: Record<
  Action,
  { label: string; confirm: string; hint: string; icon: IconName }
> = {
  transfer: {
    label: MEMBER_TEXTS.transfer,
    confirm: MEMBER_TEXTS.confirmTransfer,
    hint: MEMBER_TEXTS.transferHint,
    icon: 'account-switch-outline',
  },
  remove: {
    label: MEMBER_TEXTS.remove,
    confirm: MEMBER_TEXTS.confirmRemove,
    hint: MEMBER_TEXTS.removeHint,
    icon: 'account-remove-outline',
  },
  leave: {
    label: MEMBER_TEXTS.leave,
    confirm: MEMBER_TEXTS.confirmLeave,
    hint: MEMBER_TEXTS.leaveHint,
    icon: 'logout',
  },
};

function Failure({ text }: { text: string }) {
  return <Notice text={text} tone="negative" icon="alert-circle-outline" />;
}

function Row({
  name,
  caption,
  trailing,
  children,
}: {
  name: string;
  caption?: string | null;
  trailing?: ReactNode;
  children?: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.row, { borderColor: colors.border }]}>
      <View style={styles.line}>
        <View style={styles.texts}>
          <Text numberOfLines={1} style={[styles.name, { color: colors.text }]}>
            {name}
          </Text>
          {caption ? (
            <Text
              numberOfLines={1}
              style={[styles.caption, { color: colors.muted }]}
            >
              {caption}
            </Text>
          ) : null}
        </View>
        {trailing}
      </View>
      <Flow>{children}</Flow>
    </View>
  );
}

function useUnsent(): string | null {
  const { pending, sync } = useSpace();
  useEffect(() => sync(), [sync]);
  return unsentHold(pending);
}

function People({ onView, onClose }: PanelProps) {
  const { user } = useAuth();
  const { current, refreshSpaces } = useSpaces();
  const unsent = useUnsent();
  const { busy, error, run } = useRequest();
  const [asked, setAsked] = useState<{
    userId: string;
    action: Action;
  } | null>(null);
  const refusal = leaveRefusal(current);

  const actionsOf = ({ manageable, self }: MemberRow): Action[] => {
    if (manageable) return ['transfer', 'remove'];
    return self && refusal === null ? ['leave'] : [];
  };
  const confirm = (action: Action, userId: string) =>
    void run(
      (): Promise<unknown> =>
        action === 'transfer'
          ? transferOwnership(current.id, userId)
          : endMembership(current.id, userId),
      () => {
        setAsked(null);
        void refreshSpaces();
        if (action === 'leave') onClose();
      },
    );

  return (
    <>
      <SheetBody>
        {error ? <Failure text={error} /> : null}
        <View>
          <Flow>
            {memberRows(current, user?.id ?? '').map((row) => {
              const { userId, name } = row.member;
              const sure = asked?.userId === userId ? asked.action : null;
              const actions = actionsOf(row);
              const blocked = row.self ? unsent : null;
              return (
                <Row key={userId} name={name} caption={row.caption}>
                  {sure ? <MutedLine text={ACTIONS[sure].hint} /> : null}
                  {actions.length > 0 && blocked ? (
                    <MutedLine text={blocked} />
                  ) : null}
                  {actions.length > 0 ? (
                    <View style={styles.actions}>
                      {actions.map((action) => {
                        const { label, confirm: yes, icon } = ACTIONS[action];
                        const text = sure === action ? yes : label;
                        return (
                          <Button
                            key={action}
                            label={text}
                            accessibilityLabel={`${text}: ${name}`}
                            onPress={() =>
                              sure === action
                                ? confirm(action, userId)
                                : setAsked({ userId, action })
                            }
                            variant={sure === action ? 'danger' : 'quiet'}
                            icon={icon}
                            busy={busy && sure === action}
                            disabled={busy || blocked !== null}
                          />
                        );
                      })}
                    </View>
                  ) : null}
                </Row>
              );
            })}
          </Flow>
        </View>
        {refusal ? <MutedLine text={refusal} /> : null}
      </SheetBody>
      <SheetFooter>
        {isOwner(current) ? (
          <Button
            label={MEMBER_TEXTS.invite}
            onPress={() => onView('invite')}
            icon="account-plus-outline"
            disabled={busy}
          />
        ) : null}
        {isOwner(current) ? (
          <Button
            label={DELETION_TEXTS.space.open}
            onPress={() => onView('delete')}
            variant="quiet"
            icon="trash-can-outline"
            disabled={busy}
          />
        ) : null}
      </SheetFooter>
    </>
  );
}

function Invites() {
  const { colors } = useTheme();
  const { current } = useSpaces();
  const loading = useRequest(true);
  const acting = useRequest();
  const [invites, setInvites] = useState<InviteView[]>([]);
  const [created, setCreated] = useState<CreatedInvite | null>(null);
  const { run: load } = loading;
  const busy = loading.busy || acting.busy;
  const failure = loading.error ?? acting.error;

  useEffect(() => {
    void load(() => listInvites(current.id), setInvites);
  }, [load, current.id]);

  const create = () =>
    void acting.run(
      () => createInvite(current.id),
      (invite) => {
        setCreated(invite);
        setInvites((known) => [
          ...known,
          { id: invite.id, expiresAt: invite.expiresAt },
        ]);
      },
    );
  const revoke = (inviteId: string) =>
    void acting.run(
      () => revokeInvite(current.id, inviteId),
      () => {
        setInvites((known) => known.filter(({ id }) => id !== inviteId));
        setCreated((shown) => (shown?.id === inviteId ? null : shown));
      },
    );

  return (
    <>
      <SheetBody>
        {failure ? <Failure text={failure} /> : null}
        {created ? (
          <View style={styles.created}>
            <FieldLabel heading text={MEMBER_TEXTS.inviteCode} />
            <Text selectable style={[styles.code, { color: colors.text }]}>
              {writtenCode(created.code)}
            </Text>
            <Notice
              text={MEMBER_TEXTS.inviteOnce}
              tone="muted"
              icon="information-outline"
            />
            <Button
              label={MEMBER_TEXTS.share}
              onPress={() =>
                void Share.share({ message: writtenCode(created.code) }).catch(
                  () => undefined,
                )
              }
              variant="quiet"
              icon="content-copy"
            />
          </View>
        ) : null}
        {invites.length > 0 ? (
          <View>
            <Flow>
              <FieldLabel heading text={MEMBER_TEXTS.pending} />
              {invites.map((invite) => {
                const expiry = inviteExpiry(invite);
                return (
                  <Row
                    key={invite.id}
                    name={expiry}
                    trailing={
                      <Button
                        label={MEMBER_TEXTS.revoke}
                        accessibilityLabel={`${MEMBER_TEXTS.revoke}: ${expiry}`}
                        onPress={() => revoke(invite.id)}
                        variant="quiet"
                        disabled={busy}
                      />
                    }
                  />
                );
              })}
            </Flow>
          </View>
        ) : null}
      </SheetBody>
      <SheetFooter>
        {isFullSpace(current) ? (
          <MutedLine text={MEMBER_TEXTS.full} />
        ) : (
          <Button
            label={MEMBER_TEXTS.newInvite}
            onPress={create}
            icon="ticket-confirmation-outline"
            busy={acting.busy}
            disabled={loading.busy}
          />
        )}
      </SheetFooter>
    </>
  );
}

function Join({ onClose }: PanelProps) {
  const { switchSpace } = useSpaces();
  const unsent = useUnsent();
  const { busy, error, run } = useRequest();
  const [typed, setTyped] = useState('');
  const code = normalizeInviteCode(typed);

  const redeem = () => {
    if (!code) return;
    void run(
      () => redeemInvite(code),
      (joined) => {
        coreConfig().notify(MEMBER_TEXTS.joined, joined.name);
        switchSpace(joined.id);
        onClose();
      },
    );
  };

  return (
    <>
      <SheetBody>
        <TextField
          label={MEMBER_TEXTS.code}
          placeholder={MEMBER_TEXTS.codePlaceholder}
          autoCapitalize="characters"
          autoCorrect={false}
          value={typed}
          onChangeText={setTyped}
        />
        {error ? <Failure text={error} /> : null}
        {unsent ? <MutedLine text={unsent} /> : null}
      </SheetBody>
      <SheetFooter>
        <Button
          label={code ? MEMBER_TEXTS.redeem : MEMBER_TEXTS.codeInvalid}
          onPress={redeem}
          icon="account-arrow-right-outline"
          busy={busy}
          disabled={!code || unsent !== null}
        />
      </SheetFooter>
    </>
  );
}

function Spaces({ onClose }: PanelProps) {
  const { spaces, current, switchSpace } = useSpaces();
  const unsent = useUnsent();

  return (
    <>
      <SheetBody>
        {unsent ? <MutedLine text={unsent} /> : null}
        <View>
          {spaces.map(({ id, name }) => (
            <Row
              key={id}
              name={name}
              caption={id === current.id ? MEMBER_TEXTS.current : null}
              trailing={
                id === current.id ? null : (
                  <Button
                    label={MEMBER_TEXTS.switchTo}
                    accessibilityLabel={`${MEMBER_TEXTS.switchTo}: ${name}`}
                    onPress={() => {
                      switchSpace(id);
                      onClose();
                    }}
                    variant="quiet"
                    disabled={unsent !== null}
                  />
                )
              }
            />
          ))}
        </View>
      </SheetBody>
      <SheetFooter>{null}</SheetFooter>
    </>
  );
}

function DeleteSpace({ onView, onClose }: PanelProps) {
  const { current, refreshSpaces } = useSpaces();
  return (
    <Deletion
      target="space"
      onDelete={async (password) => {
        await deleteSpace(current.id, password);
        onClose();
        void refreshSpaces();
      }}
      onCancel={() => onView('people')}
    />
  );
}

interface PanelProps {
  onView: (view: MembersView) => void;
  onClose: () => void;
}

const PANELS: Record<MembersView, (props: PanelProps) => ReactNode> = {
  people: People,
  invite: Invites,
  join: Join,
  spaces: Spaces,
  delete: DeleteSpace,
};

export function Members({
  view,
  ...props
}: PanelProps & { view: MembersView }) {
  const Panel = PANELS[view];
  return <Panel {...props} />;
}

const styles = StyleSheet.create({
  row: {
    minHeight: TOUCH_MIN + SPACING[4],
    justifyContent: 'center',
    gap: SPACING[2],
    paddingVertical: SPACING[2],
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING[3],
  },
  texts: {
    flex: 1,
    gap: SPACING[0],
  },
  name: {
    fontFamily: FONTS.semibold,
    fontSize: FONT_SIZE.input,
  },
  caption: {
    fontFamily: FONTS.regular,
    fontSize: FONT_SIZE.small,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING[2],
  },
  created: {
    gap: SPACING[3],
  },
  code: {
    fontFamily: FONTS.semibold,
    fontSize: FONT_SIZE.heading,
    fontVariant: ['tabular-nums'],
  },
});
