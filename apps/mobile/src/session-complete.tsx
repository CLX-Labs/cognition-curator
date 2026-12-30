import React, { useEffect, useRef, useState } from 'react';
import { Animated, StatusBar, StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { gutter } from './brand';
import { closing, coverFor, palettes, type CoverPalette } from './covers';
import { plural } from './forecast';
import { Icon, type IconName } from './icon';
import LandingShelf, { landingTime } from './landing-shelf';
import { Curtain, nativeDriver, Rise, motion, useCountUp } from './motion';
import { ReviewFeedbackCue, type ReviewFeedback } from './review-feedback';
import type { SessionSummary } from './session-summary';
import { SyncNotice, Text, colors, fonts } from './ui';
import { useReducedMotion } from './use-reduced-motion';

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
              color={colors.onInk}
              largest={roomy ? 132 : 96}
              decks={summary.decks.map(({ deck }) => ({ deck }))}
            />
          </View>
        )}
        {!!summary.returns.length && (
          <View style={styles.returns}>
            <Icon name="calendar" size={26} color={colors.onInkMuted} />
            {summary.returns.map(({ label, count }, index) => (
              <Rise key={label} index={index + Math.round(arrival / motion.stagger / 2)}>
                <View
                  accessible
                  accessibilityLabel={`${label}, ${plural(count, 'card')} back`}
                  style={styles.return}
                >
                  <Text allowFontScaling={false} style={styles.returnCount}>
                    {count}
                  </Text>
                  <Text allowFontScaling={false} numberOfLines={1} style={styles.returnDay}>
                    {label}
                  </Text>
                </View>
              </Rise>
            ))}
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
  figure: { fontFamily: fonts.poster, textAlign: 'center', color: colors.onInk },
  title: {
    fontFamily: fonts.poster,
    fontSize: 40,
    lineHeight: 44,
    textAlign: 'center',
    color: colors.onInk,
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
  outcomeText: { fontFamily: fonts.answer, fontSize: 24, lineHeight: 28, color: colors.onInk },
  returns: { flexDirection: 'row', alignItems: 'center', gap: 22 },
  return: { alignItems: 'center', maxWidth: 110 },
  returnCount: { fontFamily: fonts.answer, fontSize: 24, lineHeight: 28, color: colors.onInk },
  returnDay: { fontSize: 14, lineHeight: 18, fontWeight: '600', color: colors.onInkMuted },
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
