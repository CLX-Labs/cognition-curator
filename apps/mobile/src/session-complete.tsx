import React, { useEffect, useRef, useState } from 'react';
import { Animated, StatusBar, StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Deck } from '@recollect/contracts';
import { gutter } from './brand';
import { closing, coverFor, palettes, type CoverPalette } from './covers';
import { plural } from './forecast';
import { Icon, type IconName } from './icon';
import LandingShelf, { landingTime } from './landing-shelf';
import { Curtain, nativeDriver, Rise, motion, useCountUp } from './motion';
import { ReviewFeedbackCue, type ReviewFeedback } from './review-feedback';
import type { SessionSummary } from './session-summary';
import { SyncNotice, Text, fonts } from './ui';
import { useReducedMotion } from './use-reduced-motion';
import { useColors } from './theme';

/**
 * How long the way out waits. A second tap meant for the last card lands where
 * this page's button is about to be; it must not close a page nobody has seen.
 */
export const EXIT_DELAY = 700;

/**
 * The end of a session: the last deck's colour lifts away, the posters land back
 * on the shelf while the count ticks up, and the cards say when they return.
 * One fixed page. Everything on it is already saved.
 */
export default function SessionComplete({
  summary,
  practice,
  feedback,
  from,
  footer,
}: {
  summary: SessionSummary;
  practice: boolean;
  feedback: ReviewFeedback | null;
  /** The colour the session ended on. */
  from: CoverPalette | null;
  footer: React.ReactNode;
}) {
  const colors = useColors();
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const total = summary.remembered + summary.unsure;
  const arrival = landingTime(summary.decks.length);
  const count = useCountUp(total, arrival);
  const ending = practice ? 'Practice complete' : 'Session complete';
  const roomy = height > 760;
  const figure = roomy ? 170 : 120;
  const [leaving, setLeaving] = useState(!total);
  useEffect(() => {
    if (leaving) return;
    const timer = setTimeout(() => setLeaving(true), EXIT_DELAY);
    return () => clearTimeout(timer);
  }, [leaving]);
  return (
    <SafeAreaView style={styles.page}>
      <StatusBar barStyle="light-content" />
      <SyncNotice />
      <View style={styles.center}>
        {total ? (
          <View>
            <Text
              allowFontScaling={false}
              accessibilityLabel={plural(total, 'card')}
              style={[styles.figure, { fontSize: figure, lineHeight: figure }]}
            >
              {count}
            </Text>
            <Text
              accessibilityRole="header"
              accessibilityLabel={ending + (summary.unsure ? '. Nicely done' : '. Perfect')}
              allowFontScaling={false}
              style={styles.title}
            >
              {summary.unsure ? 'Nicely done' : 'Perfect'}
            </Text>
          </View>
        ) : (
          <View style={{ alignItems: 'center', gap: 14 }}>
            <Icon name="check" size={84} color={palettes.green.mark} weight="bold" />
            <Text
              accessibilityRole="header"
              accessibilityLabel={ending + '. All caught up'}
              allowFontScaling={false}
              style={styles.title}
            >
              All caught up
            </Text>
          </View>
        )}
        {!!total && (
          <View style={styles.outcomes}>
            <Outcome
              icon="check"
              value={summary.remembered}
              label="remembered"
              color={palettes.green.mark}
            />
            <Outcome
              icon="again"
              value={summary.unsure}
              label="not sure"
              color={palettes.yellow.ground}
            />
          </View>
        )}
        {!!summary.decks.length && (
          <View style={{ alignSelf: 'stretch' }}>
            <LandingShelf
              color={closing.text}
              largest={roomy ? 132 : 96}
              decks={summary.decks.map(({ deck }) => ({ deck }))}
            />
          </View>
        )}
        {!!summary.returns.length && (
          <View style={styles.returns}>
            <Text allowFontScaling={false} style={styles.returnText}>
              Coming back
            </Text>
            <View style={styles.returnDays}>
              {summary.returns.map(({ label, count, decks }, index) => (
                <Rise
                  key={label}
                  index={index + Math.round(arrival / motion.stagger / 2)}
                  style={styles.return}
                >
                  <View
                    accessible
                    accessibilityLabel={`${label}, ${plural(count, 'card')} back`}
                    style={{ alignItems: 'center', gap: 8 }}
                  >
                    <ReturningCards count={count} decks={decks} />
                    <Text
                      allowFontScaling={false}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      style={[styles.returnText, { color: closing.text }]}
                    >
                      {label}
                    </Text>
                  </View>
                </Rise>
              ))}
            </View>
          </View>
        )}
      </View>
      <View style={styles.footer}>{leaving && <Rise distance={24}>{footer}</Rise>}</View>
      {!!total && !summary.unsure && (
        <Confetti
          colors={summary.decks.flatMap(({ deck }) => {
            const { palette } = coverFor(deck);
            return [palette.ground, palette.mark];
          })}
          height={height}
        />
      )}
      {from && <Curtain color={from.ground} height={height} />}
      {/* The last card's outcome, clear of the numbers below. */}
      <ReviewFeedbackCue
        feedback={feedback}
        style={{ top: insets.top + 2, borderWidth: 1, borderColor: colors.muted }}
      />
    </SafeAreaView>
  );
}

function Outcome({
  icon,
  value,
  label,
  color,
}: {
  icon: IconName;
  value: number;
  label: string;
  color: string;
}) {
  return (
    <View accessible accessibilityLabel={value + ' ' + label} style={styles.outcome}>
      <Icon name={icon} size={20} color={color} weight="heavy" />
      <Text allowFontScaling={false} style={styles.outcomeText}>
        {value}
      </Text>
    </View>
  );
}

/** How far each card of a stack leans, from the front one back. */
const LEAN = [0, 13, -13];

/** The cards due on one day: a small stack in their decks' colours, with how many on top. */
function ReturningCards({ count, decks }: { count: number; decks: Deck[] }) {
  const covers = decks.length ? decks.map((deck) => coverFor(deck).palette) : [palettes.stone];
  const layers = Math.min(count, LEAN.length);
  return (
    <View style={styles.stack}>
      {Array.from({ length: layers }, (_, index) => {
        // Drawn from the back: one leans out to the left, one to the right, the count on top.
        const behind = layers - 1 - index;
        const palette = covers[behind % covers.length]!;
        return (
          <View
            key={behind}
            style={[
              styles.card,
              {
                backgroundColor: palette.ground,
                transform: [{ translateX: LEAN[behind]! * 0.55 }, { rotate: LEAN[behind] + 'deg' }],
              },
            ]}
          >
            {!behind && (
              <Text
                allowFontScaling={false}
                style={[
                  styles.returnCount,
                  { color: palette.text },
                  count > 99 && { fontSize: 16 },
                ]}
              >
                {count}
              </Text>
            )}
          </View>
        );
      })}
    </View>
  );
}

const PIECES = 18;
/** Scraps of the reviewed covers, thrown once when every card was remembered. */
function Confetti({ colors: scraps, height }: { colors: string[]; height: number }) {
  const reduceMotion = useReducedMotion();
  const value = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduceMotion) return;
    const animation = Animated.timing(value, {
      toValue: 1,
      delay: 200,
      duration: 1700,
      useNativeDriver: nativeDriver,
    });
    animation.start();
    return () => animation.stop();
  }, [reduceMotion, value]);
  if (reduceMotion || !scraps.length) return null;
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={StyleSheet.absoluteFill}
    >
      {Array.from({ length: PIECES }, (_, index) => {
        // Spread by index, so every session throws the same tidy handful.
        const across = ((index * 37) % 100) / 100;
        const drift = (((index * 53) % 100) / 100 - 0.5) * 160;
        const turn = 180 + ((index * 71) % 5) * 120;
        const size = 10 + (index % 3) * 5;
        return (
          <Animated.View
            key={index}
            style={{
              position: 'absolute',
              top: -40,
              left: `${across * 96}%`,
              width: size,
              height: index % 2 ? size : size * 1.7,
              borderRadius: index % 4 === 0 ? size : 3,
              backgroundColor: scraps[index % scraps.length],
              opacity: value.interpolate({ inputRange: [0, 0.75, 1], outputRange: [1, 1, 0] }),
              transform: [
                {
                  translateY: value.interpolate({
                    inputRange: [0, 1],
                    outputRange: [-((index % 5) * 60), height * (0.62 + across * 0.4)],
                  }),
                },
                { translateX: value.interpolate({ inputRange: [0, 1], outputRange: [0, drift] }) },
                {
                  rotate: value.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['0deg', turn + 'deg'],
                  }),
                },
              ],
            }}
          />
        );
      })}
    </View>
  );
}

/** Quiet text on the page, which is ink in both appearances. */
const CLOSING_MUTED = '#A6A6A6';
const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: closing.ground },
  center: {
    flex: 1,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'space-evenly',
    paddingHorizontal: gutter,
  },
  figure: { fontFamily: fonts.poster, textAlign: 'center', color: closing.text },
  title: {
    fontFamily: fonts.poster,
    fontSize: 40,
    lineHeight: 44,
    textAlign: 'center',
    color: closing.text,
  },
  outcomes: { flexDirection: 'row', gap: 12 },
  outcome: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 18,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#2A2A2A',
  },
  outcomeText: { fontFamily: fonts.answer, fontSize: 24, lineHeight: 28, color: closing.text },
  returns: { alignSelf: 'stretch', alignItems: 'center', gap: 12 },
  returnDays: { alignSelf: 'stretch', flexDirection: 'row', justifyContent: 'center', gap: 8 },
  return: { flexShrink: 1, flexBasis: 88 },
  stack: { width: 38, height: 48 },
  card: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 9,
    // The page between the cards, so a stack of one colour still reads as a stack.
    borderWidth: 1.5,
    borderColor: closing.ground,
  },
  returnCount: { fontFamily: fonts.answer, fontSize: 22, lineHeight: 26 },
  returnText: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '600',
    textAlign: 'center',
    color: CLOSING_MUTED,
  },
  footer: {
    width: '100%',
    maxWidth: 480,
    minHeight: 76,
    alignSelf: 'center',
    justifyContent: 'flex-end',
    paddingHorizontal: gutter,
    paddingBottom: 12,
  },
});
