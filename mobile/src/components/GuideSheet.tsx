import { type ComponentRef, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useRequest } from '@dunari/core/api/useRequest';
import type { SubscriptionView } from '@dunari/core/api/subscription';
import { useAuth } from '@dunari/core/auth/AuthContext';
import { ACCOUNT_TEXTS } from '@dunari/core/lib/account';
import {
  ASSISTANT_TEXTS,
  GUIDE_STEP_DEPTH,
  guideStep,
} from '@dunari/core/lib/assistantChat';
import {
  PROPOSAL_SETTLED,
  PROPOSAL_TEXTS,
  type Proposal,
} from '@dunari/core/lib/assistantProposal';
import {
  type Mark,
  richText,
  type TextBlock,
} from '@dunari/core/lib/assistantText';
import { ASSISTANT_LIMITS } from '@dunari/core/lib/assistantTools';
import { PLAN_TEXTS, planStatus } from '@dunari/core/lib/plans';
import {
  type Assistant,
  type ChatItem,
  hasApplied,
  type ProposalState,
} from '@dunari/core/sync/useAssistant';
import { mixed } from '../../../brand/contrast';
import { CATEGORY_TINT } from '../../../brand/theme';
import { useReducedMotion } from '../motion';
import {
  BORDER_WIDTH,
  FONT_SIZE,
  FONTS,
  ICON_SIZE,
  lineHeight,
  OPACITY,
  RADIUS,
  SPACING,
  type ThemeColors,
  TOUCH_MIN,
  useTheme,
} from '../theme/theme';
import { webSite } from '../webPages';
import { Traveler } from './brand/Traveler';
import { Button } from './Button';
import { MutedLine } from './Card';
import { FieldLabel } from './FieldLabel';
import { Flow } from './Flow';
import { Icon } from './Icon';
import { Notice } from './Notice';
import { RoundButton } from './RoundButton';
import { Sheet, SheetBody, SheetFooter } from './Sheet';
import { TextField } from './TextField';

const HERO_SIZE = TOUCH_MIN * 2 + SPACING[8];
const INPUT_LINES = 5;
const BUBBLE_WIDTH = '85%';

const markColor = (mark: Mark, colors: ThemeColors) =>
  ({
    bold: colors.text,
    highlight: colors.accent,
    positive: colors.positive,
    negative: colors.negative,
  })[mark];

function Line({ block }: { block: TextBlock }) {
  const { colors } = useTheme();
  return (
    <Text style={[styles.text, styles.shrink, { color: colors.text }]}>
      {block.spans.map((span, index) =>
        span.mark ? (
          <Text
            key={index}
            style={[styles.strong, { color: markColor(span.mark, colors) }]}
          >
            {span.text}
          </Text>
        ) : (
          span.text
        ),
      )}
    </Text>
  );
}

function Reply({ text }: { text: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.bubble, { backgroundColor: colors.surfaceRaised }]}>
      {richText(text).map((block, index) => (
        <View key={index} style={styles.point}>
          {block.kind === 'item' ? (
            <View style={[styles.dot, { backgroundColor: colors.accent }]} />
          ) : null}
          <Line block={block} />
        </View>
      ))}
    </View>
  );
}

function ProposalCard({
  id,
  proposal,
  state,
  assistant,
}: {
  id: number;
  proposal: Proposal;
  state: ProposalState;
  assistant: Assistant;
}) {
  const { colors } = useTheme();
  const pending = state === 'pending';
  return (
    <View
      accessibilityLabel={proposal.summary}
      style={[
        styles.proposal,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <FieldLabel heading text={proposal.summary} />
      {proposal.lines.map((line, index) => (
        <View key={index} style={styles.change}>
          <Text
            style={[
              styles.kind,
              {
                color:
                  line.action === 'delete' ? colors.negative : colors.muted,
              },
            ]}
          >
            {PROPOSAL_TEXTS[line.action]} · {PROPOSAL_TEXTS[line.type]}
          </Text>
          <Text style={[styles.text, styles.strong, { color: colors.text }]}>
            {line.title}
          </Text>
          <Text style={[styles.detail, { color: colors.muted }]}>
            {line.detail}
          </Text>
        </View>
      ))}
      {pending && proposal.lines.some((line) => line.action === 'delete') ? (
        <Notice
          text={PROPOSAL_TEXTS.deleteWarning}
          tone="negative"
          icon="alert-circle-outline"
        />
      ) : null}
      {pending ? (
        <View style={styles.actions}>
          <View style={styles.grow}>
            <Button
              label={PROPOSAL_TEXTS.decline}
              variant="quiet"
              onPress={() => assistant.decline(id)}
            />
          </View>
          <View style={styles.grow}>
            <Button
              label={PROPOSAL_TEXTS.confirm}
              onPress={() => assistant.confirm(id)}
            />
          </View>
        </View>
      ) : (
        <View style={styles.actions}>
          <Text
            accessibilityLiveRegion="polite"
            style={[styles.detail, styles.grow, { color: colors.muted }]}
          >
            {PROPOSAL_SETTLED[state]}
          </Text>
          {state === 'applied' ? (
            <Button
              label={PROPOSAL_TEXTS.undo}
              variant="quiet"
              icon="undo-variant"
              onPress={() => assistant.undo(id)}
            />
          ) : null}
        </View>
      )}
    </View>
  );
}

function Item({ item, assistant }: { item: ChatItem; assistant: Assistant }) {
  const { colors } = useTheme();
  if (item.kind === 'proposal') {
    return (
      <ProposalCard
        id={item.id}
        proposal={item.proposal}
        state={item.state}
        assistant={assistant}
      />
    );
  }
  if (item.kind === 'assistant') return <Reply text={item.text} />;
  return (
    <View
      style={[
        styles.bubble,
        styles.mine,
        {
          backgroundColor: mixed(
            colors.accent,
            colors.background,
            CATEGORY_TINT,
          ),
        },
      ]}
    >
      <Text style={[styles.text, { color: colors.text }]}>{item.text}</Text>
    </View>
  );
}

function Speech({ text }: { text: string }) {
  const { colors } = useTheme();
  return (
    <Text
      style={[
        styles.speech,
        {
          color: colors.text,
          backgroundColor: colors.surface,
          borderColor: colors.border,
        },
      ]}
    >
      {text}
    </Text>
  );
}

function Hello({ onPick }: { onPick: (text: string) => void }) {
  const { colors } = useTheme();
  const { user } = useAuth();
  return (
    <View style={styles.hello}>
      <Traveler size={HERO_SIZE} />
      <Speech text={ASSISTANT_TEXTS.greeting(user?.name ?? '')} />
      <View style={styles.ideas}>
        {ASSISTANT_TEXTS.suggestions.map((idea) => (
          <Pressable
            key={idea}
            accessibilityRole="button"
            onPress={() => onPick(idea)}
            style={({ pressed }) => [
              styles.idea,
              {
                borderColor: colors.border,
                opacity: pressed ? OPACITY.pressed : 1,
              },
            ]}
          >
            <Text style={[styles.text, { color: colors.text }]}>{idea}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function Chat({ assistant }: { assistant: Assistant }) {
  const { colors } = useTheme();
  const still = useReducedMotion();
  const { height } = useWindowDimensions();
  const [text, setText] = useState('');
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const { items, streaming, busy, error } = assistant;
  const upcoming = (items[items.length - 1]?.id ?? 0) + 1;

  const submit = () => {
    if (busy || !text.trim()) return;
    assistant.send(text);
    setText('');
  };

  return (
    <View style={[styles.chat, { height }]}>
      <ScrollView
        ref={list}
        style={styles.grow}
        contentContainerStyle={styles.items}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() =>
          list.current?.scrollToEnd({ animated: !still })
        }
      >
        {items.length === 0 && !busy ? (
          <Hello onPick={assistant.send} />
        ) : (
          <Flow>
            {items.map((item) => (
              <View key={item.id} style={styles.item}>
                <Item item={item} assistant={assistant} />
              </View>
            ))}
            {busy ? (
              <View key={upcoming} style={styles.item}>
                {streaming ? (
                  <Reply text={streaming} />
                ) : (
                  <ActivityIndicator
                    accessibilityLabel={ASSISTANT_TEXTS.thinking}
                    color={colors.muted}
                    style={styles.thinking}
                  />
                )}
              </View>
            ) : null}
          </Flow>
        )}
      </ScrollView>
      <SheetFooter>
        {error ? (
          <Notice text={error} tone="negative" icon="alert-circle-outline" />
        ) : null}
        <TextField
          bare
          multiline
          label={ASSISTANT_TEXTS.placeholder}
          placeholder={ASSISTANT_TEXTS.placeholder}
          maxLength={ASSISTANT_LIMITS.maxUserChars}
          value={text}
          onChangeText={setText}
          style={styles.input}
          trailing={
            <View style={styles.send}>
              {busy ? (
                <RoundButton
                  label={ASSISTANT_TEXTS.stop}
                  icon="stop"
                  onPress={assistant.stop}
                />
              ) : (
                <RoundButton
                  filled={text.trim().length > 0}
                  label={ASSISTANT_TEXTS.send}
                  icon="arrow-up"
                  onPress={submit}
                />
              )}
            </View>
          }
        />
      </SheetFooter>
    </View>
  );
}

function Consent({
  assistant,
  onClose,
}: {
  assistant: Assistant;
  onClose: () => void;
}) {
  const request = useRequest();
  return (
    <>
      <SheetBody>
        <MutedLine text={ASSISTANT_TEXTS.consentBody} />
        {request.error ? (
          <Notice
            text={request.error}
            tone="negative"
            icon="alert-circle-outline"
          />
        ) : null}
      </SheetBody>
      <SheetFooter>
        <Button
          label={ASSISTANT_TEXTS.consentAccept}
          busy={request.busy}
          onPress={() =>
            void request.run(async () => {
              const { allowed } = await assistant.consent();
              if (!allowed) onClose();
            })
          }
        />
        <Button
          label={ACCOUNT_TEXTS.cancel}
          variant="quiet"
          disabled={request.busy}
          onPress={onClose}
        />
      </SheetFooter>
    </>
  );
}

interface Props {
  visible: boolean;
  assistant: Assistant;
  subscription: SubscriptionView | null;
  onClose: () => void;
}

function Locked({ subscription }: Pick<Props, 'subscription'>) {
  const { colors } = useTheme();
  if (subscription && planStatus(subscription).paying) {
    return (
      <SheetBody last>
        <Notice
          text={PLAN_TEXTS.guideOff}
          tone="negative"
          icon="alert-circle-outline"
        />
      </SheetBody>
    );
  }
  return (
    <SheetBody last>
      <View style={styles.pitch}>
        <Traveler size={HERO_SIZE} />
        <Speech text={PLAN_TEXTS.inPlan} />
      </View>
      <View
        style={[
          styles.proposal,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        {PLAN_TEXTS.benefits.map((benefit) => (
          <View key={benefit} style={styles.point}>
            <Icon
              name="check-circle"
              size={ICON_SIZE.md}
              color={colors.accent}
            />
            <Text style={[styles.text, styles.shrink, { color: colors.text }]}>
              {benefit}
            </Text>
          </View>
        ))}
      </View>
      {webSite ? (
        <View style={[styles.where, { backgroundColor: colors.surfaceRaised }]}>
          <Text style={[styles.detail, { color: colors.muted }]}>
            {PLAN_TEXTS.subscribeOn}
          </Text>
          <Text
            selectable
            style={[styles.text, styles.strong, { color: colors.accent }]}
          >
            {webSite}
          </Text>
        </View>
      ) : null}
    </SheetBody>
  );
}

export function GuideSheet({
  visible,
  assistant,
  subscription,
  onClose,
}: Props) {
  const { colors } = useTheme();
  const { status, items } = assistant;
  const waiting = status?.waiting ?? 0;
  const [restarting, setRestarting] = useState(false);
  const step = guideStep(status, restarting);
  const undoable = hasApplied(items);
  const restart = () => {
    setRestarting(false);
    assistant.reset();
  };
  const title = {
    locked: ASSISTANT_TEXTS.title,
    consent: status?.requested
      ? ASSISTANT_TEXTS.requestedTitle
      : ASSISTANT_TEXTS.consentTitle,
    waiting: ASSISTANT_TEXTS.waitingTitle,
    restart: PROPOSAL_TEXTS.resetTitle,
    chat: ASSISTANT_TEXTS.title,
  }[step];

  return (
    <Sheet
      visible={visible}
      title={title}
      step={String(GUIDE_STEP_DEPTH[step])}
      aside={
        step === 'chat' && items.length > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={ASSISTANT_TEXTS.newChat}
            onPress={undoable ? () => setRestarting(true) : restart}
            style={styles.again}
          >
            <Icon name="refresh" size={ICON_SIZE.lg} color={colors.muted} />
          </Pressable>
        ) : null
      }
      onBack={step === 'restart' ? () => setRestarting(false) : undefined}
      onClose={onClose}
    >
      {step === 'locked' ? <Locked subscription={subscription} /> : null}
      {step === 'chat' ? <Chat assistant={assistant} /> : null}
      {step === 'consent' ? (
        <Consent assistant={assistant} onClose={onClose} />
      ) : null}
      {step === 'waiting' ? (
        <>
          <SheetBody>
            <MutedLine text={ASSISTANT_TEXTS.waiting(waiting)} />
          </SheetBody>
          <SheetFooter>
            <Button label={ASSISTANT_TEXTS.close} onPress={onClose} />
          </SheetFooter>
        </>
      ) : null}
      {step === 'restart' ? (
        <>
          <SheetBody>
            <Notice
              text={PROPOSAL_TEXTS.resetWarning}
              tone="negative"
              icon="alert-circle-outline"
            />
          </SheetBody>
          <SheetFooter>
            <Button
              label={ASSISTANT_TEXTS.newChat}
              icon="refresh"
              onPress={restart}
            />
          </SheetFooter>
        </>
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  chat: {
    flexShrink: 1,
  },
  grow: {
    flex: 1,
  },
  shrink: {
    flexShrink: 1,
  },
  items: {
    flexGrow: 1,
    paddingHorizontal: SPACING[6],
    paddingVertical: SPACING[2],
  },
  item: {
    paddingBottom: SPACING[3],
  },
  bubble: {
    alignSelf: 'flex-start',
    maxWidth: BUBBLE_WIDTH,
    paddingHorizontal: SPACING[4],
    paddingVertical: SPACING[3],
    borderRadius: RADIUS.card,
    gap: SPACING[2],
  },
  mine: {
    alignSelf: 'flex-end',
  },
  point: {
    flexDirection: 'row',
    gap: SPACING[2],
  },
  dot: {
    width: SPACING[1],
    height: SPACING[1],
    borderRadius: SPACING[1] / 2,
    marginTop: (lineHeight(FONT_SIZE.body) - SPACING[1]) / 2,
  },
  text: {
    fontFamily: FONTS.regular,
    fontSize: FONT_SIZE.body,
    lineHeight: lineHeight(FONT_SIZE.body),
  },
  strong: {
    fontFamily: FONTS.semibold,
  },
  detail: {
    fontFamily: FONTS.regular,
    fontSize: FONT_SIZE.small,
    lineHeight: lineHeight(FONT_SIZE.small),
  },
  kind: {
    fontFamily: FONTS.medium,
    fontSize: FONT_SIZE.caption,
  },
  thinking: {
    alignSelf: 'flex-start',
    padding: SPACING[3],
  },
  proposal: {
    padding: SPACING[4],
    borderWidth: BORDER_WIDTH,
    borderRadius: RADIUS.card,
    gap: SPACING[3],
  },
  change: {
    gap: SPACING[0] / 2,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING[2],
  },
  pitch: {
    alignItems: 'center',
    gap: SPACING[4],
  },
  where: {
    alignItems: 'center',
    padding: SPACING[4],
    borderRadius: RADIUS.card,
    gap: SPACING[0],
  },
  hello: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING[4],
  },
  speech: {
    paddingHorizontal: SPACING[4],
    paddingVertical: SPACING[2],
    borderWidth: BORDER_WIDTH,
    borderRadius: RADIUS.card,
    overflow: 'hidden',
    fontFamily: FONTS.medium,
    fontSize: FONT_SIZE.body,
  },
  ideas: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: SPACING[2],
  },
  idea: {
    minHeight: TOUCH_MIN,
    justifyContent: 'center',
    paddingHorizontal: SPACING[4],
    borderWidth: BORDER_WIDTH,
    borderRadius: RADIUS.control,
  },
  input: {
    maxHeight: lineHeight(FONT_SIZE.input) * INPUT_LINES,
  },
  send: {
    alignSelf: 'flex-end',
    padding: SPACING[0] / 2,
  },
  again: {
    width: TOUCH_MIN,
    height: TOUCH_MIN,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
