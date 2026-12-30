import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, StatusBar, StyleSheet, View, useWindowDimensions } from 'react-native';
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
import { Button, IconButton, MenuButton, SyncNotice, Text, fonts, reportError } from './ui';
import { gutter } from './brand';
import { closing, coverFor, isDeep, type Cover } from './covers';
import { plural } from './forecast';
import type { MenuItem } from './controls';
import { Icon, type IconName } from './icon';
import { FillBar, PressScale } from './motion';
import SessionComplete from './session-complete';
import { summarizeSession, type SessionResult } from './session-summary';
import { useReducedMotion } from './use-reduced-motion';
import ReviewCard from './review-card';
import { createReviewHaptics } from './review-haptics';
import { ReviewFeedbackCue, type ReviewFeedback } from './review-feedback';
import { ReviewReadingSheet, type ReviewReadingSection } from './review-reading-sheet';
import { useColors } from './theme';

type ReviewParams = {
  deckId?: string;
  categoryId?: string;
  practice?: string;
  cardId?: string;
  id?: string;
};
type Departing = {
  card: Card;
  cover: Cover;
  photo: string | null | undefined;
  revealed: boolean;
  remembered: boolean;
};
type ReadingSection = ReviewReadingSection;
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
  if (seconds < 3600) return Math.round(seconds / 60) + ' min';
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
  const colors = useColors();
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
            {!reviewed && data.cards.some((item) => inScope(data, item.deckId, params)) && (
              <Button
                title="Practice all cards"
                icon="today"
                variant="ghost"
                color={closing.text}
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
            <Button
              title="Done"
              label={
                params.deckId
                  ? 'Back to deck'
                  : params.categoryId
                    ? 'Back to category'
                    : 'Back to today'
              }
              variant="onDeep"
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
  const blocked = busy || !!reading;
  const scheduledFor =
    specific && Date.parse(card.schedule.dueAt) > Date.now()
      ? new Date(card.schedule.dueAt).toLocaleDateString()
      : null;
  const category =
    params.categoryId &&
    (data.reviewSettings?.categories.find((item) => item.id === params.categoryId)?.name ??
      'Uncategorized');
  const options: MenuItem[] = [
    { title: 'Read in full', icon: 'expand', onPress: () => openReading('card') },
    ...(!revealed && card.hint
      ? [{ title: 'Show a hint', icon: 'hint' as const, onPress: () => openReading('hint') }]
      : []),
    ...(revealed && card.explanation
      ? [{ title: 'More context', icon: 'info' as const, onPress: () => openReading('context') }]
      : []),
    { title: 'Edit or delete card', icon: 'pencil', onPress: manageCard },
  ];
  const controls = {
    minHeight: 96 * Math.min(1.4, Math.max(1, fontScale)) + Math.max(insets.bottom, 14),
    paddingBottom: Math.max(insets.bottom, 14),
  };
  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: palette.ground }}
      edges={['top', 'left', 'right']}
    >
      <StatusBar barStyle={isDeep(palette) ? 'light-content' : 'dark-content'} />
      <View style={styles.top}>
        <View style={styles.header}>
          <IconButton
            icon="close"
            label="Finish later"
            size={40}
            color={palette.text}
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          />
          <SessionProgress reviewed={reviewed} total={total} color={palette.text} />
          <MenuButton
            icon="more"
            label="Card options"
            size={40}
            color={palette.text}
            disabled={blocked}
            items={options}
          />
        </View>
        <View style={styles.about}>
          {practice && <Icon name="again" size={13} color={palette.text} />}
          <Text
            numberOfLines={1}
            accessibilityLabel={[
              deck?.name ?? 'Your review',
              practice
                ? 'Free practice. ' +
                  (scheduledFor
                    ? 'Next scheduled review ' + scheduledFor
                    : 'Practice includes cards that are not due yet.')
                : category
                  ? category + ' review'
                  : 'Daily review',
            ].join('. ')}
            style={[styles.aboutText, { color: palette.text }]}
          >
            {[deck?.name ?? 'Your review', practice && (scheduledFor ?? 'Practice')]
              .filter(Boolean)
              .join(' · ')}
          </Text>
        </View>
        <SyncNotice />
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
      <View
        testID="review-controls"
        style={[
          styles.controls,
          controls,
          { backgroundColor: revealed ? colors.background : palette.ground },
        ]}
      >
        {revealed ? (
          <>
            <RatingArea
              title="Not sure"
              detail={duration(intervals.again)}
              icon="again"
              disabled={blocked}
              onPress={() => answer(false)}
            />
            <RatingArea
              title="I remember"
              detail={duration(intervals.good)}
              icon="check"
              solid
              disabled={blocked}
              onPress={() => answer(true)}
            />
          </>
        ) : (
          <>
            <View style={{ flex: 1 }}>
              <Button
                title="Show answer"
                variant={isDeep(palette) ? 'onDeep' : 'onPale'}
                disabled={blocked}
                onPress={flip}
              />
            </View>
            {!!card.hint && (
              <IconButton
                icon="hint"
                label="Hint"
                size={54}
                color={palette.text}
                disabled={blocked}
                onPress={() => openReading('hint')}
              />
            )}
          </>
        )}
        <ReviewFeedbackCue feedback={feedback} />
      </View>
      <ReviewReadingSheet
        card={card}
        palette={palette}
        revealed={revealed}
        section={reading}
        onClose={() => setReading(null)}
        onManage={manageCard}
      />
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
  onPress,
}: {
  title: string;
  /** When the card comes back. */
  detail: string;
  icon: IconName;
  solid?: boolean;
  disabled: boolean;
  onPress(): void;
}) {
  const colors = useColors();
  const color = solid ? colors.onInk : colors.ink;
  return (
    <PressScale
      to={0.95}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={'Back in ' + detail}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.rating, { backgroundColor: solid ? colors.ink : colors.surfaceStrong }]}
    >
      <Icon name={icon} size={24} color={color} weight="bold" />
      <View style={{ flexShrink: 1 }}>
        <Text
          maxFontSizeMultiplier={1.3}
          numberOfLines={1}
          adjustsFontSizeToFit
          style={[styles.ratingTitle, { color }]}
        >
          {title}
        </Text>
        <Text maxFontSizeMultiplier={1.3} style={[styles.ratingDetail, { color }]}>
          {detail}
        </Text>
      </View>
    </PressScale>
  );
}

const styles = StyleSheet.create({
  top: { zIndex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingTop: 4,
  },
  about: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: gutter + 40,
    paddingTop: 2,
    paddingBottom: 4,
  },
  aboutText: { fontSize: 14, lineHeight: 18, fontWeight: '600' },
  progress: { flex: 1, flexDirection: 'row', gap: 4 },
  segment: { flex: 1, height: 6, borderRadius: 3, overflow: 'hidden' },
  stage: { flex: 1, minHeight: 0, overflow: 'hidden' },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  rating: {
    flex: 1,
    alignSelf: 'stretch',
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderRadius: 26,
    paddingHorizontal: 12,
  },
  ratingTitle: { fontFamily: fonts.answer, fontSize: 22, lineHeight: 26 },
  ratingDetail: { fontSize: 14, lineHeight: 18, fontWeight: '600', opacity: 0.8 },
});
