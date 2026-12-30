import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AppState,
  Pressable,
  StatusBar,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { previewIntervals } from '@recollect/scheduler';
import {
  categoryForDeck,
  effectiveReviewCadence,
  scheduledReviewEnabled,
  type Card,
} from '@recollect/contracts';
import { useStore } from './store';
import { activeDeck, dueCards, type LocalSnapshot } from './repository';
import { Button, IconButton, Row, SyncNotice, Text, colors, fonts, reportError, s } from './ui';
import { gutter } from './brand';
import { coverFor, type Cover } from './covers';
import { plural } from './forecast';
import { Icon, type IconName } from './icon';
import { FillBar } from './motion';
import SessionComplete from './session-complete';
import { summarizeSession, type SessionResult } from './session-summary';
import { Sheet } from './sheet';
import { useReducedMotion } from './use-reduced-motion';
import ReviewCard from './review-card';
import { createReviewHaptics } from './review-haptics';
import { ReviewFeedbackCue, type ReviewFeedback } from './review-feedback';
import { ReviewReadingSheet } from './review-reading-sheet';

type ReviewParams = {
  deckId?: string;
  categoryId?: string;
  practice?: string;
  cardId?: string;
  id?: string;
};
/** `options` is the menu in front of the card; the rest open the reader. */
type Departing = {
  card: Card;
  cover: Cover;
  photo: string | null | undefined;
  revealed: boolean;
  remembered: boolean;
};
type ReadingSection = 'card' | 'hint' | 'context' | 'options';
function inScope(data: LocalSnapshot, deckId: string, params: ReviewParams) {
  return (
    (!params.deckId || params.deckId === deckId) &&
    (!params.categoryId ||
      (categoryForDeck(data.reviewSettings, deckId)?.id ?? 'uncategorized') === params.categoryId)
  );
}
function eligibleCard(
  data: LocalSnapshot,
  id: string,
  practice: boolean,
  params: ReviewParams = {},
  now = Date.now(),
) {
  const card = data.cards.find((item) => item.id === id && !item.deletedAt);
  const deck = card && data.decks.find((item) => item.id === card.deckId && !item.deletedAt);
  return card &&
    deck &&
    inScope(data, deck.id, params) &&
    (practice ||
      (activeDeck(deck, now) &&
        scheduledReviewEnabled(data.reviewSettings, deck.id) &&
        Date.parse(card.schedule.dueAt) <= now))
    ? card
    : undefined;
}
function duration(seconds: number) {
  if (seconds < 3600) return plural(Math.round(seconds / 60), 'minute');
  if (seconds < 86400) return plural(Math.round(seconds / 3600), 'hour');
  return plural(Math.round(seconds / 86400), 'day');
}

export default function ReviewScreen() {
  const params = useLocalSearchParams<ReviewParams>();
  return (
    <ReviewSession
      key={[params.deckId, params.categoryId, params.practice, params.cardId ?? params.id].join(
        ':',
      )}
      params={params}
    />
  );
}

function ReviewSession({ params }: { params: ReviewParams }) {
  const { data, mutate } = useStore();
  const specific = params.cardId ?? params.id;
  // Widget fallbacks can intentionally open a card that is not due. Keep that
  // session in practice mode even after its own rating changes the due date.
  const [practice] = useState(() => {
    const selected =
      specific && data.cards.find((card) => card.id.toLowerCase() === specific.toLowerCase());
    return (
      params.practice === 'true' || Boolean(selected && !eligibleCard(data, selected.id, false))
    );
  });
  const [queue, setQueue] = useState(() => {
    const ids = (
      specific
        ? data.cards.filter((c) => c.id.toLowerCase() === specific.toLowerCase())
        : practice
          ? data.cards
          : dueCards(data)
    )
      .filter((c) => inScope(data, c.deckId, params))
      .map((c) => c.id);
    if (!params.deckId && !specific) {
      for (let i = ids.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [ids[i], ids[j]] = [ids[j]!, ids[i]!];
      }
    }
    return ids;
  });
  const [reviewed, setReviewed] = useState(0);
  const [revealedCard, setRevealedCard] = useState<string | null>(null);
  const [reader, setReader] = useState<{ cardId: string; section: ReadingSection } | null>(null);
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<SessionResult[]>([]);
  // The rated card on its way out. It is only a picture: the next card is already live.
  const [departing, setDeparting] = useState<Departing | null>(null);
  const [stage, setStage] = useState({ width: 350, height: 520 });
  const reduceMotion = useReducedMotion();
  const [feedback, setFeedback] = useState<ReviewFeedback | null>(null);
  const [haptics] = useState(createReviewHaptics);
  const feedbackSequence = useRef(0);
  const active = useRef(true);
  const focused = useRef(true);
  const foreground = useRef(
    AppState.currentState !== 'background' && AppState.currentState !== 'inactive',
  );
  const saving = useRef(false);
  const leaving = useRef(false);
  const started = useRef(Date.now());
  const lastCover = useRef<Cover | null>(null);
  const insets = useSafeAreaInsets();
  const { fontScale } = useWindowDimensions();
  const latestData = useRef(data);
  latestData.current = data;
  const savingCard = useRef<string | null>(null);
  // Revalidate the original order; sync must never add cards to this session.
  // The current save refreshes SQLite before its promise resolves, so retain
  // that one card until answer() consumes it exactly once.
  const eligibleIds = useMemo(() => {
    const decks = new Set(data.decks.filter((deck) => !deck.deletedAt).map((deck) => deck.id));
    const cards = practice ? data.cards : dueCards(data);
    return new Set(
      cards
        .filter(
          (card) => !card.deletedAt && decks.has(card.deckId) && inScope(data, card.deckId, params),
        )
        .map((card) => card.id),
    );
  }, [data, practice, params.deckId, params.categoryId]);
  const availableQueue = queue.filter((id) => id === savingCard.current || eligibleIds.has(id));
  const card = data.cards.find((item) => item.id === availableQueue[0] && !item.deletedAt);
  const currentCard = useRef(card?.id);
  currentCard.current = card?.id;
  const revealed = !!card && revealedCard === card.id;
  const reading = card && reader?.cardId === card.id ? reader.section : null;
  const total = reviewed + availableQueue.length;
  useEffect(() => {
    setQueue((current) => {
      const next = current.filter((id) => id === savingCard.current || eligibleIds.has(id));
      return next.length === current.length ? current : next;
    });
  }, [eligibleIds, busy]);

  function setReading(section: ReadingSection | null) {
    setReader(section && card ? { cardId: card.id, section } : null);
  }
  useEffect(() => {
    active.current = true;
    foreground.current =
      AppState.currentState !== 'background' && AppState.currentState !== 'inactive';
    haptics.setActive(focused.current && foreground.current);
    const subscription = AppState.addEventListener('change', (state) => {
      foreground.current = state === 'active';
      haptics.setActive(focused.current && foreground.current);
    });
    return () => {
      active.current = false;
      haptics.setActive(false);
      subscription.remove();
    };
  }, [haptics]);
  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      haptics.setActive(foreground.current);
      return () => {
        focused.current = false;
        haptics.setActive(false);
      };
    }, [haptics]),
  );
  useEffect(() => {
    if (!feedback) return;
    const timeout = setTimeout(() => {
      setFeedback((current) => (current?.id === feedback.id ? null : current));
    }, 500);
    return () => clearTimeout(timeout);
  }, [feedback]);
  useEffect(() => {
    started.current = Date.now();
  }, [card?.id]);

  function advance(cardId: string) {
    setRevealedCard(null);
    setReader(null);
    setQueue((current) => current.filter((id) => id !== cardId));
    setReviewed((count) => count + 1);
  }
  /** Starts saving a response. Returns whether one was accepted. */
  function answer(remembered: boolean) {
    if (
      !card ||
      card.id !== currentCard.current ||
      !active.current ||
      !focused.current ||
      saving.current ||
      leaving.current ||
      reading
    )
      return false;
    if (!eligibleCard(latestData.current, card.id, practice, params)) {
      setQueue((current) => current.filter((id) => id !== card.id));
      return false;
    }
    void save(card, remembered);
    return true;
  }
  async function save(card: Card, remembered: boolean) {
    haptics.cancel();
    saving.current = true;
    savingCard.current = card.id;
    setBusy(true);
    setFeedback(null);
    try {
      await mutate((repo) =>
        repo.rateCard(card.id, remembered ? 'good' : 'again', Date.now() - started.current),
      );
      if (!active.current) return;
      setFeedback({ id: ++feedbackSequence.current, remembered });
      haptics.answer(remembered);
      setResults((current) => [...current, { cardId: card.id, deckId: card.deckId, remembered }]);
      if (!reduceMotion) {
        const deck = latestData.current.decks.find((item) => item.id === card.deckId);
        setDeparting({
          card,
          cover: coverFor(deck ?? { id: card.deckId, name: '' }),
          photo: deck?.imageDataUrl,
          revealed,
          remembered,
        });
      }
      advance(card.id);
    } catch (error) {
      if (active.current) reportError(error);
    } finally {
      saving.current = false;
      savingCard.current = null;
      if (active.current) setBusy(false);
    }
  }

  function openReading(section: ReadingSection) {
    if (!active.current || !focused.current || saving.current || leaving.current || busy || reading)
      return;
    if (section === 'hint') haptics.reveal();
    else haptics.cancel();
    setReading(section);
  }

  function openFromOptions(section: ReadingSection) {
    if (section === 'hint') haptics.reveal();
    setReading(section);
  }
  function flip() {
    if (
      !card ||
      !active.current ||
      !focused.current ||
      saving.current ||
      leaving.current ||
      busy ||
      reading
    )
      return;
    if (!revealed) haptics.reveal();
    else haptics.cancel();
    setRevealedCard(revealed ? null : card.id);
  }

  function manageCard() {
    if (
      !card ||
      card.id !== currentCard.current ||
      !reading ||
      !active.current ||
      !focused.current ||
      saving.current ||
      leaving.current
    )
      return;
    leaving.current = true;
    haptics.setActive(false);
    setBusy(true);
    setReading(null);
    router.replace({ pathname: '/cards/[id]', params: { id: card.id } });
  }

  if (!card) {
    const scoped = data.decks.find((deck) => deck.id === params.deckId);
    const summary = summarizeSession(results, data);
    return (
      <SessionComplete
        summary={summary}
        feedback={feedback}
        practice={practice}
        from={lastCover.current?.palette ?? (scoped ? coverFor(scoped).palette : null)}
        footer={
          <>
            <Button
              title={
                params.deckId
                  ? 'Back to deck'
                  : params.categoryId
                    ? 'Back to category'
                    : 'Back to today'
              }
              variant="inverse"
              onPress={() =>
                params.deckId
                  ? router.dismissTo({ pathname: '/decks/[id]', params: { id: params.deckId } })
                  : params.categoryId
                    ? router.dismissTo({
                        pathname: '/categories/[id]',
                        params: { id: params.categoryId },
                      })
                    : router.dismissTo('/')
              }
            />
            {!reviewed && data.cards.some((item) => inScope(data, item.deckId, params)) && (
              <Button
                title="Practice all cards"
                variant="ghost"
                color={colors.onInk}
                onPress={() =>
                  router.replace({
                    pathname: '/review',
                    params: {
                      practice: 'true',
                      ...(params.deckId ? { deckId: params.deckId } : {}),
                      ...(params.categoryId ? { categoryId: params.categoryId } : {}),
                    },
                  })
                }
              />
            )}
          </>
        }
      />
    );
  }

  const deck = data.decks.find((d) => d.id === card.deckId);
  const cover = coverFor(deck ?? { id: card.deckId, name: '' });
  lastCover.current = cover;
  const { palette } = cover;
  const intervals = previewIntervals(
    card.schedule,
    new Date(
      Math.max(Date.now(), Date.parse(card.schedule.lastReviewedAt ?? '') || 0),
    ).toISOString(),
    undefined,
    effectiveReviewCadence(data.reviewSettings, card.deckId),
  );
  const mode = practice
    ? 'Free practice'
    : params.categoryId
      ? (data.reviewSettings?.categories.find((category) => category.id === params.categoryId)
          ?.name ?? 'Uncategorized') + ' review'
      : 'Daily review';
  const blocked = busy || !!reading;
  const controls = {
    minHeight: 122 * Math.min(1.5, Math.max(1, fontScale)) + insets.bottom,
    paddingBottom: insets.bottom + 8,
  };
  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: palette.ground }}
      edges={['top', 'left', 'right']}
    >
      <StatusBar barStyle={palette.text === colors.onInk ? 'light-content' : 'dark-content'} />
      <View style={styles.top}>
        <SessionProgress reviewed={reviewed} total={total} color={palette.text} />
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1} style={[s.label, { fontSize: 16.5, color: palette.text }]}>
              {deck?.name ?? 'Your review'}
            </Text>
            <Text numberOfLines={1} style={[s.caption, { color: palette.text }]}>
              {mode}
            </Text>
          </View>
          <IconButton
            icon="more"
            label="Card options"
            color={palette.text}
            disabled={blocked}
            onPress={() => openReading('options')}
          />
          <IconButton
            icon="close"
            label="Finish later"
            size={26}
            color={palette.text}
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          />
        </View>
        {practice && !revealed && (
          <Text style={[s.caption, styles.note, { color: palette.text }]}>
            {specific && Date.parse(card.schedule.dueAt) > Date.now()
              ? 'Next scheduled review ' + new Date(card.schedule.dueAt).toLocaleDateString()
              : 'Practice includes cards that are not due yet.'}
          </Text>
        )}
        <View style={styles.notice}>
          <SyncNotice feedback="errors" />
        </View>
      </View>
      <View
        style={styles.stage}
        onLayout={({ nativeEvent: { layout } }) =>
          setStage({ width: layout.width, height: layout.height })
        }
      >
        {[
          // The outgoing card keeps its key, so its own movement carries on uninterrupted.
          departing && departing.card.id !== card.id && (
            <ReviewCard
              key={departing.card.id}
              {...departing}
              stage={stage}
              disabled
              departing={departing.remembered ? 'remembered' : 'missed'}
              onDeparted={() => setDeparting((current) => (current === departing ? null : current))}
            />
          ),
          <ReviewCard
            key={card.id}
            card={card}
            cover={cover}
            photo={deck?.imageDataUrl}
            stage={stage}
            arriving={reviewed > 0}
            revealed={revealed}
            disabled={blocked}
            onFlip={flip}
            onAnswer={answer}
            onRead={() => openReading('card')}
            onContext={() => openReading('context')}
          />,
        ]}
      </View>
      <View testID="review-controls">
        {revealed ? (
          <View style={{ flexDirection: 'row' }}>
            <RatingArea
              title="Not sure"
              detail={'Back in ' + duration(intervals.again)}
              icon="again"
              disabled={blocked}
              style={controls}
              onPress={() => answer(false)}
            />
            <RatingArea
              title="I remember"
              detail={'Back in ' + duration(intervals.good)}
              icon="check"
              solid
              disabled={blocked}
              style={controls}
              onPress={() => answer(true)}
            />
          </View>
        ) : (
          <View style={[styles.reveal, controls, { backgroundColor: palette.deep }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Show the answer"
              accessibilityState={{ disabled: blocked }}
              disabled={blocked}
              onPress={flip}
              style={styles.revealAction}
            >
              <Text style={[styles.revealText, { color: palette.text }]}>Tap for the answer</Text>
            </Pressable>
            <IconButton
              icon="expand"
              label="Read in full"
              size={22}
              color={palette.text}
              disabled={blocked}
              onPress={() => openReading('card')}
            />
            {!!card.hint && (
              <Button
                title="Hint"
                icon="hint"
                variant="inverse"
                size="compact"
                disabled={blocked}
                onPress={() => openReading('hint')}
              />
            )}
          </View>
        )}
        <ReviewFeedbackCue feedback={feedback} />
      </View>
      <Sheet open={reading === 'options'} title="This card" onClose={() => setReading(null)}>
        <View style={s.list}>
          <Row icon="expand" title="Read in full" onPress={() => openFromOptions('card')} />
          {!revealed && !!card.hint && (
            <Row icon="hint" title="Show a hint" onPress={() => openFromOptions('hint')} />
          )}
          {revealed && !!card.explanation && (
            <Row icon="library" title="More context" onPress={() => openFromOptions('context')} />
          )}
          <Row
            icon="pencil"
            title="Edit or delete card"
            detail="Leaves the review. Cards you rated are saved."
            onPress={manageCard}
          />
        </View>
      </Sheet>
      {reading && reading !== 'options' && (
        <ReviewReadingSheet
          card={card}
          palette={palette}
          revealed={revealed}
          section={reading}
          onClose={() => setReading(null)}
          onManage={manageCard}
        />
      )}
    </SafeAreaView>
  );
}

/** A segment per card, or one bar once segments would be too fine to read. */
function SessionProgress({
  reviewed,
  total,
  color,
}: {
  reviewed: number;
  total: number;
  color: string;
}) {
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: total, now: reviewed }}
      accessibilityLabel="Cards reviewed"
      style={styles.progress}
    >
      {/* The current card counts as filled, so a new session never looks empty. */}
      {total <= 24 ? (
        Array.from({ length: total }, (_, index) => (
          <Segment key={index} amount={index <= reviewed ? 1 : 0} color={color} />
        ))
      ) : (
        <Segment amount={(reviewed + 1) / total} color={color} />
      )}
    </View>
  );
}

function Segment({ amount, color }: { amount: number; color: string }) {
  return (
    <View style={styles.segment}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: color, opacity: 0.32 }]} />
      <FillBar amount={amount} from={amount} color={color} style={StyleSheet.absoluteFill} />
    </View>
  );
}

function RatingArea({
  title,
  detail,
  icon,
  solid = false,
  disabled,
  style,
  onPress,
}: {
  title: string;
  detail: string;
  icon: IconName;
  solid?: boolean;
  disabled: boolean;
  style: { minHeight: number; paddingBottom: number };
  onPress(): void;
}) {
  const color = solid ? colors.onInk : colors.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={detail}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.rating,
        style,
        { backgroundColor: solid ? colors.ink : colors.surfaceStrong },
        pressed && { opacity: 0.82 },
      ]}
    >
      <Icon name={icon} size={27} color={color} />
      <Text
        maxFontSizeMultiplier={1.5}
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[styles.ratingTitle, { color }]}
      >
        {title}
      </Text>
      <Text
        maxFontSizeMultiplier={1.5}
        style={{ fontSize: 15.5, lineHeight: 20, fontWeight: '500', color }}
      >
        {detail}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  top: { zIndex: 1 },
  progress: { flexDirection: 'row', gap: 4, paddingHorizontal: gutter, paddingTop: 8 },
  segment: { flex: 1, height: 4, borderRadius: 2, overflow: 'hidden' },
  stage: { flex: 1, minHeight: 0, overflow: 'hidden' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: gutter,
    paddingRight: 8,
    paddingTop: 6,
  },
  note: { paddingHorizontal: gutter, paddingTop: 2 },
  notice: { paddingHorizontal: gutter, paddingTop: 6 },
  reveal: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 4,
    paddingTop: 20,
    paddingHorizontal: gutter,
  },
  revealAction: { flex: 1, minHeight: 46, justifyContent: 'center' },
  revealText: { fontSize: 22, lineHeight: 28, fontWeight: '700' },
  rating: { flex: 1, paddingTop: 18, paddingHorizontal: gutter },
  ratingTitle: { fontFamily: fonts.answer, fontSize: 26, lineHeight: 30, marginTop: 7 },
});
