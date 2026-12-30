import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Image,
  PanResponder,
  Platform,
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
import { ANSWER_WIDTH, fitPoster } from './poster-type';
import { Button, IconButton, Text, colors, fonts } from './ui';
import { isHorizontalReviewDrag, reviewSwipe } from './review-gesture';
import { useReducedMotion } from './use-reduced-motion';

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
  revealed: boolean;
  disabled: boolean;
  onFlip(): void;
  onAnswer(remembered: boolean): void;
  onRead(): void;
  onContext(): void;
}) {
  const reduceMotion = useReducedMotion();
  const { fontScale } = useWindowDimensions();
  const { photo, onError } = useDeckPhoto(imageDataUrl);
  const [stage, setStage] = useState({ width: 350, height: 520 });
  const drag = useRef(new Animated.Value(0)).current;
  const rise = useRef(new Animated.Value(1)).current;
  const previousFace = useRef(revealed);
  const dragged = useRef(false);
  const cancelled = useRef(false);
  const latest = useRef({ disabled, onAnswer, width: stage.width, reduceMotion });
  latest.current = { disabled, onAnswer, width: stage.width, reduceMotion };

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
      useNativeDriver: Platform.OS !== 'web',
    });
    animation.start();
    return () => animation.stop();
  }, [revealed, reduceMotion, rise]);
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
        const answer = reviewSwipe(gesture, latest.current.width);
        if (!latest.current.disabled && !cancelled.current && answer)
          latest.current.onAnswer(answer === 'remembered');
        resetDrag();
      },
      onPanResponderTerminationRequest: () => true,
      onPanResponderTerminate: () => {
        cancelled.current = true;
        resetDrag();
      },
    }),
  );

  function resetDrag() {
    if (latest.current.reduceMotion) drag.setValue(0);
    else
      Animated.spring(drag, {
        toValue: 0,
        speed: 24,
        bounciness: 0,
        useNativeDriver: Platform.OS !== 'web',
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
  const alone = fitPoster(
    card.front,
    { width: room, height: revealed ? stage.height * 0.36 - 40 : stage.height - 80 },
    { max: revealed ? 72 : 80, min: 26 * scale },
  );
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
    outputRange: ['-3deg', '0deg', '3deg'],
    extrapolate: 'clamp',
  });
  return (
    <View
      onLayout={({ nativeEvent: { layout } }) =>
        setStage({ width: layout.width, height: layout.height })
      }
      style={styles.stage}
    >
      <Animated.View
        testID="review-gesture"
        {...responder.panHandlers}
        style={[
          styles.stage,
          { transform: [{ translateX: drag }, { rotate: reduceMotion ? '0deg' : tilt }] },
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
            if (event.nativeEvent.actionName === 'remembered') onAnswer(true);
            if (event.nativeEvent.actionName === 'missed') onAnswer(false);
          }}
          disabled={disabled}
          onPressIn={() => {
            dragged.current = false;
          }}
          onPress={() => {
            if (!dragged.current && !disabled) onFlip();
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
            <View style={styles.expand}>
              <IconButton
                icon="expand"
                label="Read in full"
                size={22}
                disabled={disabled}
                onPress={onRead}
              />
            </View>
            {!!note && (
              <View style={styles.context}>
                <Button
                  title="More context"
                  variant="ghost"
                  size="compact"
                  disabled={disabled}
                  onPress={onContext}
                />
              </View>
            )}
          </Animated.View>
        )}
      </Animated.View>
      <DragCue drag={drag} direction={1} icon="check" title="I remember" />
      <DragCue drag={drag} direction={-1} icon="again" title="Not sure" />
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

const styles = StyleSheet.create({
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
  context: { position: 'absolute', left: gutter - 10, bottom: 6 },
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
});
