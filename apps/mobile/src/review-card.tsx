import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Image,
  PanResponder,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import type { Card } from '@recollect/contracts';
import { gutter, radius } from './brand';
import { standingMotifs, type Cover } from './covers';
import { CoverArt, useDeckPhoto } from './deck-cover';
import { Icon, type IconName } from './icon';
import { nativeDriver } from './motion';
import { ANSWER_WIDTH, descenderRoom, fitPoster } from './poster-type';
import { Button, IconButton, Text, fonts } from './ui';
import { isHorizontalReviewDrag, reviewSwipe } from './review-gesture';
import { useReducedMotion } from './use-reduced-motion';
import { createStyles, useColors } from './theme';

/** Longer answers read as prose rather than as a headline. */
const PROSE_LENGTH = 130;
const PROSE_LINE = 28;
const NOTE_LINE = 25;

/**
 * The question fills the deck's colour; the answer rises under it as a sheet.
 * One pressable covers the whole stage. Text sits above it without taking
 * touches, so taps, drags and the accessible card are the same everywhere.
 */
export default function ReviewCard({
  card,
  cover,
  photo: imageDataUrl,
  stage,
  arriving = false,
  departing,
  onDeparted,
  revealed,
  disabled,
  onFlip,
  onAnswer,
  onRead,
  onContext,
}: {
  card: Card;
  cover: Cover;
  photo?: string | null;
  /** The space both the current and the outgoing card fill. */
  stage: { width: number; height: number };
  /** Follows another card, so it steps forward as that one leaves. */
  arriving?: boolean;
  /** This card has been rated and saved. It is a picture on its way out. */
  departing?: 'remembered' | 'missed';
  onDeparted?(): void;
  revealed: boolean;
  disabled: boolean;
  onFlip?(): void;
  /** Returns whether the response was accepted and is being saved. */
  onAnswer?(remembered: boolean): boolean;
  onRead?(): void;
  onContext?(): void;
}) {
  const colors = useColors();
  const styles = useStyles();
  const reduceMotion = useReducedMotion();
  const { fontScale } = useWindowDimensions();
  const { photo, onError } = useDeckPhoto(imageDataUrl);
  const drag = useRef(new Animated.Value(0)).current;
  const rise = useRef(new Animated.Value(1)).current;
  const [stepsForward] = useState(arriving && !reduceMotion);
  const arrive = useRef(new Animated.Value(stepsForward ? 0 : 1)).current;
  const flight = useRef<'none' | 'flying' | 'gone'>('none');
  const previousFace = useRef(revealed);
  const dragged = useRef(false);
  const cancelled = useRef(false);
  const latest = useRef({ disabled, onAnswer, onDeparted, departing, stage, reduceMotion });
  latest.current = { disabled, onAnswer, onDeparted, departing, stage, reduceMotion };

  useEffect(() => {
    const changed = previousFace.current !== revealed;
    previousFace.current = revealed;
    if (reduceMotion || !changed) {
      rise.setValue(1);
      return;
    }
    rise.setValue(0);
    const animation = Animated.timing(rise, {
      toValue: 1,
      duration: 240,
      useNativeDriver: nativeDriver,
    });
    animation.start();
    return () => animation.stop();
  }, [revealed, reduceMotion, rise]);
  useEffect(() => {
    if (!stepsForward) return;
    const animation = Animated.timing(arrive, {
      toValue: 1,
      duration: 200,
      useNativeDriver: nativeDriver,
    });
    animation.start();
    return () => animation.stop();
  }, [arrive, stepsForward]);
  useEffect(() => {
    if (!departing) return;
    if (flight.current === 'gone') latest.current.onDeparted?.();
    else fly(departing === 'remembered');
  }, [departing]);
  useEffect(() => {
    // The save failed, so the card is still in play: bring it back.
    if (disabled || departing || flight.current === 'none') return;
    flight.current = 'none';
    resetDrag();
  }, [disabled, departing]);
  useEffect(
    () => () => {
      drag.stopAnimation();
      rise.stopAnimation();
    },
    [drag, rise],
  );

  const [responder] = useState(() =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, gesture) =>
        !latest.current.disabled && isHorizontalReviewDrag(gesture),
      onMoveShouldSetPanResponderCapture: (_, gesture) => {
        if (
          Math.abs(gesture.dx) > 12 ||
          Math.abs(gesture.dy) > 12 ||
          gesture.numberActiveTouches > 1
        )
          dragged.current = true;
        return !latest.current.disabled && isHorizontalReviewDrag(gesture);
      },
      onPanResponderGrant: () => {
        dragged.current = true;
        cancelled.current = false;
        drag.stopAnimation();
      },
      onPanResponderStart: (_, gesture) => {
        if (gesture.numberActiveTouches > 1) {
          cancelled.current = true;
          resetDrag();
        }
      },
      onPanResponderMove: (_, gesture) => {
        if (gesture.numberActiveTouches !== 1) {
          cancelled.current = true;
          resetDrag();
          return;
        }
        if (!latest.current.disabled && !cancelled.current) drag.setValue(gesture.dx);
      },
      onPanResponderRelease: (_, gesture) => {
        const answer = reviewSwipe(gesture, latest.current.stage.width);
        const accepted =
          !latest.current.disabled &&
          !cancelled.current &&
          !!answer &&
          !!latest.current.onAnswer?.(answer === 'remembered');
        // Saving is already under way; the card leaves without waiting for it.
        if (accepted && !latest.current.reduceMotion) fly(answer === 'remembered');
        else resetDrag();
      },
      onPanResponderTerminationRequest: () => true,
      onPanResponderTerminate: () => {
        cancelled.current = true;
        resetDrag();
      },
    }),
  );

  function fly(remembered: boolean) {
    if (flight.current !== 'none') return;
    flight.current = 'flying';
    const { width } = latest.current.stage;
    Animated.timing(drag, {
      toValue: (remembered ? 1 : -1) * width * 1.12,
      duration: 210,
      useNativeDriver: nativeDriver,
    }).start(() => {
      if (flight.current !== 'flying') return;
      flight.current = 'gone';
      if (latest.current.departing) latest.current.onDeparted?.();
    });
  }
  function resetDrag() {
    if (latest.current.reduceMotion) drag.setValue(0);
    else
      Animated.spring(drag, {
        toValue: 0,
        speed: 24,
        bounciness: 0,
        useNativeDriver: nativeDriver,
      }).start();
  }

  // Sizes below already include Dynamic Type, so the text itself does not scale again.
  const scale = Math.max(1, fontScale);
  const room = stage.width - gutter * 2;
  const artWidth = Math.min(room, 420, stage.height * 0.75);
  const artHeight = photo ? Math.round(stage.height * 0.4) : artWidth * 0.6;
  const artGap = !photo && cover.motif && standingMotifs.has(cover.motif) ? 0 : 24;
  const beside = fitPoster(
    card.front,
    { width: room, height: stage.height - artHeight - 96 },
    { max: 80, min: 30 * scale },
  );
  // The drawing gives way before the question has to shrink or be cut short.
  const showArt = !revealed && beside.used <= beside.lines;
  const fitQuestion = (height: number, max: number, min: number) =>
    fitPoster(card.front, { width: room, height }, { max, min: min * scale });
  // Beside an answer the question keeps to a third of the space, and takes up to
  // half before any of it is cut. Only then is "Read in full" needed.
  const compact = fitQuestion(stage.height * 0.36 - 40, 72, 32);
  const alone = !revealed
    ? fitQuestion(stage.height - 80, 80, 26)
    : compact.used <= compact.lines
      ? compact
      : fitQuestion(stage.height * 0.5 - 40, 40, 24);
  const question = showArt ? beside : alone;
  const questionLines = Math.min(question.used, question.lines);
  const sheetTop = revealed ? 18 + questionLines * question.lineHeight + 24 : 0;

  const sheetHeight = stage.height - sheetTop;
  const note = card.explanation.trim();
  const answerRoom = sheetHeight - 28 - (note ? 58 : 16);
  const prose = card.back.length > PROSE_LENGTH;
  const headline = fitPoster(
    card.back,
    { width: room - 48, height: note ? answerRoom * 0.7 : answerRoom },
    { max: 42, min: 22 * scale, stretch: ANSWER_WIDTH },
  );
  const answerLines = prose
    ? Math.max(1, Math.floor(answerRoom / (PROSE_LINE * scale)))
    : headline.lines;
  const answerHeight = prose
    ? answerLines * PROSE_LINE * scale
    : Math.min(headline.used, headline.lines) * headline.lineHeight;
  const noteLines = prose ? 0 : Math.floor((answerRoom - answerHeight - 18) / (NOTE_LINE * scale));

  const tilt = drag.interpolate({
    inputRange: [-240, 0, 240],
    outputRange: ['-7deg', '0deg', '7deg'],
    extrapolate: 'clamp',
  });
  return (
    <View
      pointerEvents={departing ? 'none' : 'auto'}
      accessibilityElementsHidden={!!departing}
      importantForAccessibility={departing ? 'no-hide-descendants' : 'auto'}
      style={[StyleSheet.absoluteFill, !!departing && { zIndex: 1 }]}
    >
      <Animated.View
        testID="review-gesture"
        {...responder.panHandlers}
        style={[
          styles.stage,
          {
            // Opaque, so an outgoing card slides off the next one like a sheet of paper.
            backgroundColor: cover.palette.ground,
            opacity: arrive.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }),
          },
          {
            transform: [
              { translateX: drag },
              { rotate: reduceMotion ? '0deg' : tilt },
              { scale: arrive.interpolate({ inputRange: [0, 1], outputRange: [0.95, 1] }) },
            ],
          },
        ]}
      >
        <Pressable
          testID="review-card"
          accessibilityRole="button"
          accessibilityLabel={
            revealed
              ? 'Answer: ' + card.back
              : (card.aiGenerated ? 'Concept: ' : 'Question: ') + card.front
          }
          accessibilityHint={
            revealed
              ? 'Tap to hide the answer. Swipe right if you remember, or left if you do not.'
              : 'Tap to show the answer. Swipe right if you remember, or left if you do not.'
          }
          accessibilityState={{ disabled, busy: disabled }}
          accessibilityActions={[
            { name: 'remembered', label: 'I remember' },
            { name: 'missed', label: 'I do not remember' },
          ]}
          onAccessibilityAction={(event) => {
            if (disabled) return;
            if (event.nativeEvent.actionName === 'remembered') onAnswer?.(true);
            if (event.nativeEvent.actionName === 'missed') onAnswer?.(false);
          }}
          disabled={disabled}
          onPressIn={() => {
            dragged.current = false;
          }}
          onPress={() => {
            if (!dragged.current && !disabled) onFlip?.();
          }}
          style={StyleSheet.absoluteFill}
        />
        <Animated.View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[
            styles.question,
            {
              paddingTop: revealed ? 18 : 56,
              transform: [
                {
                  translateY: rise.interpolate({
                    inputRange: [0, 1],
                    outputRange: [revealed ? 38 : -38, 0],
                  }),
                },
              ],
            },
          ]}
        >
          <Text
            testID="review-question"
            allowFontScaling={false}
            numberOfLines={question.lines}
            style={{
              fontFamily: fonts.poster,
              fontSize: question.size,
              lineHeight: question.lineHeight,
              ...descenderRoom(question.size),
              color: cover.palette.text,
            }}
          >
            {card.front}
          </Text>
        </Animated.View>
        {showArt &&
          (photo ? (
            <Image
              source={{ uri: photo }}
              accessible={false}
              resizeMode="cover"
              onError={onError}
              style={[styles.photo, { height: artHeight }]}
            />
          ) : (
            <CoverArt
              cover={cover}
              width={artWidth}
              style={[styles.art, { bottom: artGap, marginLeft: -artWidth / 2 }]}
            />
          ))}
        {revealed && (
          <Animated.View
            pointerEvents="box-none"
            style={[
              styles.sheet,
              {
                top: sheetTop,
                transform: [
                  {
                    translateY: rise.interpolate({
                      inputRange: [0, 1],
                      outputRange: [sheetHeight, 0],
                    }),
                  },
                ],
              },
            ]}
          >
            <View
              pointerEvents="none"
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={{ gap: 18 }}
            >
              <Text
                testID="review-answer"
                allowFontScaling={false}
                numberOfLines={answerLines}
                style={
                  prose
                    ? {
                        fontSize: 20 * scale,
                        lineHeight: PROSE_LINE * scale,
                        fontWeight: '500',
                        marginRight: 48,
                      }
                    : {
                        fontFamily: fonts.answer,
                        fontSize: headline.size,
                        lineHeight: headline.lineHeight,
                        ...descenderRoom(headline.size),
                        marginRight: 48,
                      }
                }
              >
                {card.back}
              </Text>
              {!!note && noteLines > 0 && (
                <Text
                  allowFontScaling={false}
                  numberOfLines={noteLines}
                  style={{
                    fontSize: 17.5 * scale,
                    lineHeight: NOTE_LINE * scale,
                    color: colors.muted,
                  }}
                >
                  {note}
                </Text>
              )}
            </View>
            {(prose || headline.used > headline.lines || question.used > question.lines) && (
              <View style={styles.expand}>
                <IconButton
                  icon="expand"
                  label="Read in full"
                  size={38}
                  disabled={disabled}
                  onPress={() => onRead?.()}
                />
              </View>
            )}
            {!!note && (
              <View style={styles.context}>
                <Button
                  fit
                  title="More context"
                  icon="info"
                  variant="secondary"
                  size="compact"
                  disabled={disabled}
                  onPress={() => onContext?.()}
                />
              </View>
            )}
          </Animated.View>
        )}
      </Animated.View>
      {!departing && (
        <>
          <DragCue drag={drag} direction={1} icon="check" title="I remember" />
          <DragCue drag={drag} direction={-1} icon="again" title="Not sure" />
        </>
      )}
    </View>
  );
}

/** Names the outcome while a card is being dragged, before it is released. */
function DragCue({
  drag,
  direction,
  icon,
  title,
}: {
  drag: Animated.Value;
  direction: 1 | -1;
  icon: IconName;
  title: string;
}) {
  const colors = useColors();
  const styles = useStyles();
  const range = [14, 50].map((distance) => distance * direction);
  const right = direction > 0;
  const color = right ? colors.onInk : colors.ink;
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.cue,
        right ? { left: gutter } : { right: gutter },
        {
          backgroundColor: right ? colors.ink : colors.surfaceStrong,
          opacity: drag.interpolate({
            inputRange: right ? range : [...range].reverse(),
            outputRange: right ? [0, 1] : [1, 0],
            extrapolate: 'clamp',
          }),
        },
      ]}
    >
      <Icon name={icon} size={18} color={color} />
      <Text style={{ fontSize: 16, lineHeight: 21, fontWeight: '700', color }}>{title}</Text>
    </Animated.View>
  );
}

const useStyles = createStyles((colors) => ({
  stage: { flex: 1, minHeight: 0 },
  question: { paddingHorizontal: gutter },
  art: { position: 'absolute', left: '50%' },
  photo: { position: 'absolute', left: 0, right: 0, bottom: 0, width: '100%' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: gutter,
    paddingTop: 28,
    overflow: 'hidden',
    backgroundColor: colors.background,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
  },
  expand: { position: 'absolute', top: 18, right: 10 },
  context: { position: 'absolute', left: gutter, bottom: 8 },
  cue: {
    position: 'absolute',
    top: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
}));
