import React, { useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import type {
  InsightDays,
  RecallCardInsights,
  RecallInsights,
  RecallTrend,
} from '@recollect/contracts';
import { palettes, type CoverPalette } from './covers';
import { plural } from './forecast';
import { Icon, type IconName } from './icon';
import { useCountUp } from './motion';
import { PourChoices } from './pour-choices';
import { RecallRing, WeekBars } from './recall-charts';
import { Button, Choices, Empty, Text, fonts } from './ui';
import { useSharedStyles } from './shared-styles';
import { useColors } from './theme';
import { Alert } from './alert';

const unsure = palettes.yellow.ground;

export function InsightRange({
  days,
  onChange,
  align,
}: {
  days: InsightDays;
  onChange(days: InsightDays): void;
  align?: 'leading' | 'trailing';
}) {
  return (
    <PourChoices<InsightDays>
      align={align}
      label="Insight time range"
      options={([7, 30, 90, null] as const).map((value) => ({
        value,
        title: value === null ? 'All' : value + 'd',
        long: value === null ? 'All time' : value + ' days',
        label: value === null ? 'All recorded history' : `Last ${value} days`,
      }))}
      selected={days}
      onSelect={onChange}
    />
  );
}

/** What the figures are and are not, one tap away from them. */
export function explainInsights() {
  Alert.alert(
    'About these numbers',
    'Self-reported recall from recorded reviews, including practice, not graded answers. Older imported history may be incomplete. Your insights include reviews saved offline on this device.\n\nShaky: unsure in at least two of the last three responses.\n\nSolid: at least three remembered in a row, within this range.\n\nA trend compares this period with the one before it, and needs at least three responses in each.',
  );
}

export function trendLabel(trend: RecallTrend) {
  if (trend.direction === 'insufficient') return 'Building a history';
  if (trend.direction === 'steady') return 'Steady';
  const points = Math.abs(Math.round(trend.changePoints ?? 0));
  return (trend.direction === 'improving' ? '↑ ' : '↓ ') + points + ' points';
}

/** The least a filled page needs for ring, figures and weeks. Below it the weeks give way. */
const ROOM_FOR_WEEKS = 316;

/** Recall as a ring, four figures as small covers, and the weeks as bars. */
export function InsightSummary({
  insights,
  fill = false,
}: {
  insights: RecallInsights;
  /** Take the height of the page instead of the content's own. */
  fill?: boolean;
}) {
  const colors = useColors();
  const s = useSharedStyles();
  const shares = { remembered: colors.accentFill, unsure, none: colors.surfaceStrong };
  const { summary } = insights;
  const rate = summary.recallRate === null ? null : Math.round(summary.recallRate);
  const shown = useCountUp(rate ?? 0);
  const [ring, setRing] = useState(200);
  const [room, setRoom] = useState(Infinity);
  const figure = Math.round(Math.min(56, ring * 0.3));
  const periods = insights.weekly.slice(-8);
  const tiles: { icon: IconName; value: number; label: string; palette: CoverPalette }[] = [
    { icon: 'flame', value: summary.activeDays, label: 'days', palette: palettes.red },
    {
      icon: 'today',
      value: summary.reviewedCardCount,
      label: 'of ' + summary.cardCount + ' cards',
      palette: palettes.violet,
    },
    {
      icon: 'check',
      value: summary.consistentRememberedCardCount,
      label: 'solid',
      palette: palettes.green,
    },
    {
      icon: 'again',
      value: summary.repeatUnsureCardCount,
      label: 'shaky',
      palette: palettes.yellow,
    },
  ];
  return (
    <View
      onLayout={({ nativeEvent }) => setRoom(nativeEvent.layout.height)}
      style={[{ gap: 18 }, fill && { flex: 1, justifyContent: 'space-evenly' }]}
    >
      <View
        accessible
        accessibilityLabel={
          rate === null
            ? 'No recall yet'
            : `${rate}% recall, as you rated it. ${summary.rememberedCount} remembered of ${summary.reviewCount}. ${trendLabel(summary.trend)}`
        }
        onLayout={({ nativeEvent }) => setRing(nativeEvent.layout.height)}
        style={[
          styles.ring,
          fill && { flex: 1.5, height: undefined, minHeight: 104, maxHeight: 280 },
        ]}
      >
        <RecallRing rate={rate} colors={shares} />
        <Text
          allowFontScaling={false}
          style={[styles.rate, { fontSize: figure, lineHeight: figure + 2 }]}
        >
          {rate === null ? '–' : shown + '%'}
        </Text>
        {ring > 170 && (
          <Text allowFontScaling={false} style={s.caption}>
            {rate === null ? 'No reviews yet' : trendLabel(summary.trend)}
          </Text>
        )}
      </View>
      <View style={styles.tiles}>
        {tiles.map(({ icon, value, label, palette }) => (
          <View
            key={icon}
            accessible
            accessibilityLabel={value + ' ' + label}
            style={[styles.tile, { backgroundColor: palette.ground }]}
          >
            <Icon name={icon} size={18} color={palette.text} />
            <Figure value={value} color={palette.text} />
            <Text
              allowFontScaling={false}
              numberOfLines={1}
              adjustsFontSizeToFit
              style={[styles.tileLabel, { color: palette.text }]}
            >
              {label}
            </Text>
          </View>
        ))}
      </View>
      {(!fill || room >= ROOM_FOR_WEEKS) && periods.some((period) => period.reviewCount > 0) && (
        <View
          accessible
          accessibilityLabel={
            'Responses each week. ' +
            periods
              .map(
                (period) =>
                  `Week of ${period.weekStart}: ${period.rememberedCount} remembered, ${period.unsureCount} unsure`,
              )
              .join('. ')
          }
          style={[{ height: 150 }, fill && { flex: 1, height: undefined, minHeight: 84 }]}
        >
          <WeekBars
            weeks={periods.map((period) => ({
              label: weekLabel(period.weekStart),
              remembered: period.rememberedCount,
              unsure: period.unsureCount,
            }))}
            colors={shares}
          />
        </View>
      )}
      {insights.excludedEditedCardCount > 0 && (
        <Text style={s.caption}>
          {insights.excludedEditedCardCount} cards changed after sharing and are excluded from this
          shared view. Personal edits stay private.
        </Text>
      )}
    </View>
  );
}

/** A tile's number. On iOS it counts to its new value when the range changes. */
function Figure({ value, color }: { value: number; color: string }) {
  const counted = useCountUp(value, 420, value);
  return (
    <Text allowFontScaling={false} style={[styles.figure, { color }]}>
      {Platform.OS === 'ios' ? counted : value}
    </Text>
  );
}

function weekLabel(weekStart: string) {
  const [year, month, day] = weekStart.split('-').map(Number) as [number, number, number];
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

/** The last few responses, oldest first. */
function History({ card, size = 10 }: { card: RecallCardInsights; size?: number }) {
  const colors = useColors();
  return (
    <View style={{ flexDirection: 'row', gap: 4 }}>
      {card.history.slice(-5).map((event) => (
        <View
          key={event.id}
          style={{
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: event.remembered ? colors.accentFill : unsure,
          }}
        />
      ))}
    </View>
  );
}

type CardFilter = 'all' | 'unsure' | 'consistent' | 'improving';
export function InsightCards({
  insights,
  search = '',
  onSelect,
}: {
  insights: RecallInsights;
  search?: string;
  onSelect(card: RecallCardInsights): void;
}) {
  const colors = useColors();
  const s = useSharedStyles();
  const [filter, setFilter] = useState<CardFilter>('all');
  const [limit, setLimit] = useState(30);
  const cards = useMemo(
    () =>
      insights.cards
        .filter((card) => {
          if (filter === 'unsure' && !card.repeatUnsure) return false;
          if (filter === 'consistent' && !card.consistentRemembered) return false;
          if (filter === 'improving' && card.trend.direction !== 'improving') return false;
          return `${card.front} ${card.back} ${card.deckName}`
            .toLocaleLowerCase()
            .includes(search.trim().toLocaleLowerCase());
        })
        .sort(
          (a, b) =>
            Number(b.repeatUnsure) - Number(a.repeatUnsure) ||
            b.unsureCount - a.unsureCount ||
            a.front.localeCompare(b.front),
        ),
    [insights, filter, search],
  );
  return (
    <View style={{ gap: 8 }}>
      <Choices<CardFilter>
        label="Show cards"
        options={[
          { value: 'all', title: 'All' },
          { value: 'unsure', title: 'Shaky' },
          { value: 'consistent', title: 'Solid' },
          { value: 'improving', title: 'Rising' },
        ]}
        selected={filter}
        onSelect={(value) => {
          setFilter(value);
          setLimit(30);
        }}
      />
      {cards.slice(0, limit).map((card) => (
        <Pressable
          key={card.id}
          accessibilityRole="button"
          accessibilityLabel={`${card.front}, ${card.rememberedCount} of ${card.reviewCount} remembered${card.repeatUnsure ? ', shaky' : card.consistentRemembered ? ', solid' : ''}`}
          onPress={() => onSelect(card)}
          style={({ pressed }) => [s.listRow, pressed && s.pressed]}
        >
          <Text numberOfLines={1} style={[s.label, { flex: 1 }]}>
            {card.front}
          </Text>
          <History card={card} />
          <Icon name="forward" size={13} color={colors.faint} />
        </Pressable>
      ))}
      {!cards.length && (
        <Empty title="No cards here" art={<Icon name="today" size={52} color={colors.bar} />} />
      )}
      {cards.length > limit && (
        <Button
          title={`${cards.length - limit} more`}
          variant="secondary"
          onPress={() => setLimit((value) => value + 30)}
        />
      )}
    </View>
  );
}

export function InsightCardHistory({ card }: { card: RecallCardInsights }) {
  const colors = useColors();
  const s = useSharedStyles();
  const events = [...card.history].reverse();
  return (
    <>
      <View style={{ gap: 6 }}>
        <Text style={{ fontFamily: fonts.answer, fontSize: 30, lineHeight: 34 }}>{card.front}</Text>
        <Text style={s.body}>{card.back}</Text>
      </View>
      <View style={styles.tiles}>
        {(
          [
            [
              card.recallRate === null ? '–' : Math.round(card.recallRate) + '%',
              'recall',
              palettes.blue,
            ],
            [card.rememberedCount, 'remembered', palettes.green],
            [card.unsureCount, 'not sure', palettes.yellow],
          ] as const
        ).map(([value, label, palette]) => (
          <View
            key={label}
            accessible
            accessibilityLabel={value + ' ' + label}
            style={[styles.tile, { backgroundColor: palette.ground }]}
          >
            <Text allowFontScaling={false} style={[styles.figure, { color: palette.text }]}>
              {value}
            </Text>
            <Text allowFontScaling={false} style={[styles.tileLabel, { color: palette.text }]}>
              {label}
            </Text>
          </View>
        ))}
      </View>
      <View>
        {events.map((event) => (
          <View key={event.id} accessible style={s.listRow}>
            <View
              style={[
                styles.outcome,
                { backgroundColor: event.remembered ? colors.accentFill : unsure },
              ]}
            >
              <Icon
                name={event.remembered ? 'check' : 'again'}
                size={14}
                color={event.remembered ? colors.onFill : palettes.yellow.text}
              />
            </View>
            <Text style={[s.label, { flex: 1 }]}>
              {event.remembered ? 'Remembered' : 'Not sure'}
              {event.rating === 'hard' ? ' (hard)' : event.rating === 'easy' ? ' (easy)' : ''}
            </Text>
            <Text style={s.caption}>
              {new Date(event.reviewedAt).toLocaleDateString(undefined, {
                month: 'short',
                day: 'numeric',
              })}{' '}
              · {Math.round(event.elapsedMs / 1000)}s
            </Text>
          </View>
        ))}
      </View>
      {!events.length && <Empty title="No responses yet" />}
      {card.historyTruncated && (
        <Text style={s.caption}>
          Latest 100 of {plural(card.historyTotal, 'response')}. Totals include every one.
        </Text>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  ring: { height: 200, alignItems: 'center', justifyContent: 'center' },
  rate: { fontFamily: fonts.poster, fontSize: 56, lineHeight: 58 },
  tiles: { flexDirection: 'row', gap: 8 },
  tile: { flex: 1, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 12, gap: 2 },
  figure: { fontFamily: fonts.answer, fontSize: 28, lineHeight: 32 },
  tileLabel: { fontSize: 13, lineHeight: 17, fontWeight: '600' },
  outcome: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
