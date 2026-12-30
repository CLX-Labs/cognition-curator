import React from 'react';
import { View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { closing, type CoverPalette } from './covers';
import { plural } from './forecast';
import LandingShelf, { landingTime } from './landing-shelf';
import { Curtain, FillBar, Rise, motion, useCountUp } from './motion';
import { ReviewFeedbackCue, type ReviewFeedback } from './review-feedback';
import type { SessionSummary } from './session-summary';
import { Screen, Text, colors, fonts } from './ui';

function recap({ remembered, unsure }: SessionSummary) {
  if (!unsure) return remembered === 1 ? 'You remembered it.' : 'You remembered every one.';
  if (!remembered)
    return unsure === 1 ? 'It comes back sooner.' : 'These come back sooner, so they can settle.';
  return `${remembered} remembered. ${unsure} will come back sooner.`;
}

/**
 * The end of a session: the last deck's colour lifts away, the posters land back
 * on the shelf while the count ticks up, and the cards say when they return.
 * Everything here is already saved, and the way out is ready from the first frame.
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
  const roomy = height > 760;
  const total = summary.remembered + summary.unsure;
  const arrival = landingTime(summary.decks.length);
  const count = useCountUp(total, arrival);
  const most = Math.max(1, ...summary.returns.map((day) => day.count));
  return (
    <View style={{ flex: 1, backgroundColor: closing.ground }}>
      <Screen
        full
        cover={closing}
        syncFeedback="errors"
        eyebrow={practice ? 'Practice complete' : 'Session complete'}
        title={total ? 'Nicely done.' : 'All caught up.'}
        footer={footer}
      >
        {total ? (
          <View accessible accessibilityLabel={plural(total, 'card') + ' back on the shelf'}>
            <Text
              allowFontScaling={false}
              style={{
                fontFamily: fonts.poster,
                fontSize: roomy ? 128 : 96,
                lineHeight: roomy ? 126 : 96,
                color: colors.onInk,
              }}
            >
              {count}
            </Text>
            <Text style={{ fontSize: 22, lineHeight: 28, fontWeight: '700', color: colors.onInk }}>
              {total === 1 ? 'card' : 'cards'} back on the shelf
            </Text>
          </View>
        ) : (
          <Text style={{ fontSize: 20, lineHeight: 28, color: colors.onInk }}>
            Your next cards will be here when they are ready.
          </Text>
        )}
        {!!summary.decks.length && (
          <LandingShelf
            color={colors.onInk}
            largest={roomy ? 132 : 104}
            decks={summary.decks.map(({ deck, count }) => ({
              deck,
              caption: plural(count, 'card'),
            }))}
          />
        )}
        {!!total && (
          <View style={{ gap: 14 }}>
            <Text style={{ fontSize: 18, lineHeight: 26, color: colors.onInk }}>
              {recap(summary)}
              {!summary.returns.length && ' Your next review dates are saved.'}
            </Text>
            {summary.returns.map(({ label, count }, index) => (
              <Rise key={label} index={index + Math.round(arrival / motion.stagger / 2)}>
                <View
                  accessible
                  accessibilityLabel={`${label}, ${plural(count, 'card')} back`}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}
                >
                  <Text
                    numberOfLines={1}
                    style={{
                      width: 112,
                      fontSize: 16,
                      lineHeight: 22,
                      fontWeight: '700',
                      color: colors.onInk,
                    }}
                  >
                    {label}
                  </Text>
                  <View style={{ flex: 1 }}>
                    <FillBar
                      amount={1}
                      delay={arrival / 2 + index * motion.stagger}
                      color={index ? colors.bar : colors.onInk}
                      style={{
                        width: `${(count / most) * 100}%`,
                        minWidth: 8,
                        height: 12,
                        borderRadius: 4,
                      }}
                    />
                  </View>
                  <Text style={{ fontSize: 16, lineHeight: 22, color: colors.onInkMuted }}>
                    {plural(count, 'card')}
                  </Text>
                </View>
              </Rise>
            ))}
          </View>
        )}
      </Screen>
      {from && <Curtain color={from.ground} height={height} />}
      {/* The last card's outcome, clear of the numbers below. */}
      <ReviewFeedbackCue
        feedback={feedback}
        style={{ top: insets.top + 2, borderWidth: 1, borderColor: colors.muted }}
      />
    </View>
  );
}
