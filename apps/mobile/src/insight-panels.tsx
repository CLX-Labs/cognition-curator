import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import type {
  InsightDays,
  RecallCardInsights,
  RecallInsights,
  RecallTrend,
} from '@recollect/contracts';
import { Button, Choices, Empty, Field, Panel, Text, colors, fonts, s } from './ui';
import { Icon } from './icon';
import { GrowUp, useCountUp } from './motion';

export function InsightRange({
  days,
  onChange,
}: {
  days: InsightDays;
  onChange(days: InsightDays): void;
}) {
  return (
    <Choices
      label="Insight time range"
      options={([7, 30, 90, null] as const).map((value) => ({
        value,
        title: value === null ? 'All' : `${value} days`,
        label: value === null ? 'All recorded history' : `Last ${value} days`,
      }))}
      selected={days}
      onSelect={onChange}
    />
  );
}

export function trendLabel(trend: RecallTrend) {
  if (trend.direction === 'insufficient') return 'Building a history';
  if (trend.direction === 'steady') return 'Holding steady';
  return `${trend.direction === 'improving' ? 'Improving' : 'More uncertainty'}, ${Math.abs(Math.round(trend.changePoints ?? 0))} points`;
}

export function InsightSummary({ insights }: { insights: RecallInsights }) {
  const summary = insights.summary;
  const rate = useCountUp(Math.round(summary.recallRate ?? 0));
  const periods = insights.weekly.slice(-8);
  const highest = Math.max(1, ...periods.map((period) => period.reviewCount));
  const barHeight = (reviews: number) => Math.max(4, (reviews / highest) * 100);
  return (
    <>
      <View style={{ gap: 6 }}>
        <Text style={s.body}>Recall, as you rated it</Text>
        {summary.recallRate !== null && (
          <Text
            maxFontSizeMultiplier={1.4}
            style={{ fontFamily: fonts.poster, fontSize: 104, lineHeight: 106 }}
          >
            {rate}%
          </Text>
        )}
        <Text style={s.sectionTitle}>{trendLabel(summary.trend)}</Text>
        <Text style={s.body}>
          {summary.rememberedCount} remembered of {summary.reviewCount} responses.{' '}
          {summary.trend.direction === 'insufficient'
            ? 'A trend needs at least three responses in both this period and the previous one.'
            : `Compared with the ${summary.trend.comparisonDays} days before.`}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 18 }}>
        {[
          [summary.repeatUnsureCardCount, 'cards repeatedly unsure'],
          [summary.consistentRememberedCardCount, 'cards consistently remembered'],
          [`${summary.reviewedCardCount}/${summary.cardCount}`, 'cards reviewed'],
          [summary.activeDays, 'days active'],
        ].map(([value, label]) => (
          <View key={label} accessible style={{ width: '50%', paddingRight: 14 }}>
            <Text style={s.metric}>{value}</Text>
            <Text style={s.body}>{label}</Text>
          </View>
        ))}
      </View>
      <View style={{ gap: 12 }}>
        <Text accessibilityRole="header" style={s.sectionTitle}>
          Responses each week
        </Text>
        {periods.length > 0 ? (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 7, minHeight: 150 }}>
              {periods.map((period, index) => (
                <View
                  key={period.weekStart}
                  accessible
                  accessibilityLabel={`Week of ${period.weekStart}: ${period.rememberedCount} remembered, ${period.unsureCount} unsure`}
                  style={{ flex: 1, alignItems: 'center', gap: 5 }}
                >
                  <Text maxFontSizeMultiplier={1.3} style={chartLabel}>
                    {period.reviewCount}
                  </Text>
                  <View style={{ width: '100%', maxWidth: 56 }}>
                    <GrowUp
                      key={periods[0]!.weekStart + periods.length}
                      height={barHeight(period.reviewCount)}
                      track={barHeight(period.reviewCount)}
                      index={index}
                    >
                      <View style={{ flex: 1, gap: 2 }}>
                        {!!period.unsureCount && (
                          <View style={{ flex: period.unsureCount, backgroundColor: colors.bar }} />
                        )}
                        {!!period.rememberedCount && (
                          <View
                            style={{ flex: period.rememberedCount, backgroundColor: colors.ink }}
                          />
                        )}
                        {!period.reviewCount && (
                          <View style={{ flex: 1, backgroundColor: colors.surfaceStrong }} />
                        )}
                      </View>
                    </GrowUp>
                  </View>
                  <Text maxFontSizeMultiplier={1.3} numberOfLines={1} style={chartLabel}>
                    {weekLabel(period.weekStart)}
                  </Text>
                </View>
              ))}
            </View>
            <View style={[s.row, { gap: 18 }]}>
              <Legend color={colors.ink} title="Remembered" />
              <Legend color={colors.bar} title="Not sure" />
            </View>
          </>
        ) : (
          <Text style={s.body}>Complete a few reviews to start seeing patterns.</Text>
        )}
      </View>
      {insights.excludedEditedCardCount > 0 && (
        <Text style={s.caption}>
          {insights.excludedEditedCardCount} cards changed after sharing and are excluded from this
          shared view. Personal edits stay private.
        </Text>
      )}
    </>
  );
}

const chartLabel = { fontSize: 13, lineHeight: 17, color: colors.muted };
function weekLabel(weekStart: string) {
  const [year, month, day] = weekStart.split('-').map(Number) as [number, number, number];
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    month: 'numeric',
    day: 'numeric',
  });
}
function Legend({ color, title }: { color: string; title: string }) {
  return (
    <View style={[s.row, { gap: 7 }]}>
      <View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: color }} />
      <Text style={s.caption}>{title}</Text>
    </View>
  );
}

type CardFilter = 'all' | 'unsure' | 'consistent' | 'improving';
export function InsightCards({
  insights,
  onSelect,
}: {
  insights: RecallInsights;
  onSelect(card: RecallCardInsights): void;
}) {
  const [filter, setFilter] = useState<CardFilter>('all');
  const [search, setSearch] = useState('');
  const [limit, setLimit] = useState(20);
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
    <>
      <View style={s.between}>
        <Text style={s.sectionTitle}>Card by card</Text>
        <Text style={s.caption}>{cards.length} cards</Text>
      </View>
      <Text style={s.caption}>
        Repeatedly unsure: at least two of the last three responses. Consistent: at least three
        remembered in a row, within this range.
      </Text>
      <Field
        label="Find a card"
        hideLabel
        icon="search"
        placeholder="Card title, answer, or deck"
        value={search}
        onChangeText={(value) => {
          setSearch(value);
          setLimit(20);
        }}
      />
      <View style={[s.row, { flexWrap: 'wrap', gap: 8 }]}>
        {(
          [
            ['all', 'All cards'],
            ['unsure', 'Needs practice'],
            ['consistent', 'Consistent'],
            ['improving', 'Improving'],
          ] as const
        ).map(([value, title]) => (
          <Pressable
            key={value}
            accessibilityRole="button"
            accessibilityState={{ selected: filter === value }}
            onPress={() => {
              setFilter(value);
              setLimit(20);
            }}
            style={{
              minHeight: 44,
              paddingHorizontal: 14,
              justifyContent: 'center',
              borderRadius: 12,
              backgroundColor: filter === value ? colors.ink : colors.surface,
            }}
          >
            <Text
              style={{
                fontSize: 15,
                lineHeight: 21,
                fontWeight: '700',
                color: filter === value ? colors.onInk : colors.ink,
              }}
            >
              {title}
            </Text>
          </Pressable>
        ))}
      </View>
      {!!cards.length && (
        <View style={s.list}>
          {cards.slice(0, limit).map((card) => (
            <Pressable
              key={card.id}
              accessibilityRole="button"
              accessibilityLabel={`Recall history for ${card.front}, ${card.rememberedCount} remembered, ${card.unsureCount} unsure`}
              onPress={() => onSelect(card)}
              style={({ pressed }) => [s.listRow, pressed && s.pressed]}
            >
              <View style={{ flex: 1, gap: 5 }}>
                <Text numberOfLines={2} style={s.rowTitle}>
                  {card.front}
                </Text>
                <Text style={s.caption}>
                  {card.deckName}
                  {card.reviewCount
                    ? ` · ${card.rememberedCount} of ${card.reviewCount} remembered`
                    : ' · No responses in this period'}
                </Text>
                {card.reviewCount > 0 && (
                  <View
                    style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, paddingVertical: 2 }}
                  >
                    {card.history.slice(-10).map((event) => (
                      <View
                        key={event.id}
                        style={{
                          width: 14,
                          height: 14,
                          borderRadius: 3,
                          backgroundColor: event.remembered ? colors.ink : colors.background,
                          borderWidth: 2,
                          borderColor: event.remembered ? colors.ink : colors.faint,
                        }}
                      />
                    ))}
                  </View>
                )}
                <Text
                  style={[
                    s.caption,
                    (card.repeatUnsure || card.consistentRemembered) && {
                      color: colors.ink,
                      fontWeight: '700',
                    },
                  ]}
                >
                  {card.repeatUnsure
                    ? 'Repeatedly unsure'
                    : card.consistentRemembered
                      ? 'Consistently remembered'
                      : trendLabel(card.trend)}
                </Text>
              </View>
              <Icon name="forward" size={18} color={colors.faint} />
            </Pressable>
          ))}
        </View>
      )}
      {!cards.length && (
        <Empty title="No cards in this view" detail="Try another time range or filter." />
      )}
      {cards.length > limit && (
        <Button
          title={`Show more (${cards.length - limit} remaining)`}
          variant="secondary"
          onPress={() => setLimit((value) => value + 20)}
        />
      )}
    </>
  );
}

export function InsightCardHistory({ card }: { card: RecallCardInsights }) {
  const events = [...card.history].reverse();
  return (
    <>
      <Panel tint>
        <Text style={{ fontFamily: fonts.answer, fontSize: 28, lineHeight: 32 }}>{card.front}</Text>
        <Text style={s.body}>{card.back}</Text>
      </Panel>
      <Panel>
        <Text style={s.sectionTitle}>
          {card.recallRate === null
            ? 'No recall history yet'
            : `${Math.round(card.recallRate)}% self-reported recall`}
        </Text>
        <Text style={s.body}>
          {card.rememberedCount} remembered · {card.unsureCount} unsure · {card.reviewCount}{' '}
          responses
        </Text>
        <Text style={s.label}>{trendLabel(card.trend)}</Text>
        <Text style={s.caption}>
          Current run:{' '}
          {card.rememberedStreak
            ? `${card.rememberedStreak} remembered`
            : card.unsureStreak
              ? `${card.unsureStreak} unsure`
              : 'no responses'}
          .
        </Text>
      </Panel>
      <Text accessibilityRole="header" style={s.sectionTitle}>
        Response history
      </Text>
      <Text style={s.caption}>
        Latest first. Card text reflects the current shared version or your current card; older
        responses may predate edits.
      </Text>
      {events.map((event) => (
        <View
          key={event.id}
          style={[
            s.between,
            { paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.line },
          ]}
        >
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={s.label}>
              {event.remembered ? 'Remembered' : 'Not sure'}
              {event.rating === 'hard' ? ' (hard)' : event.rating === 'easy' ? ' (easy)' : ''}
            </Text>
            <Text style={s.caption}>{new Date(event.reviewedAt).toLocaleString()}</Text>
          </View>
          <Text style={s.caption}>{Math.round(event.elapsedMs / 1000)}s</Text>
        </View>
      ))}
      {!events.length && (
        <Empty
          title="A fresh start"
          detail="This card has no recorded responses in the selected period."
        />
      )}
      {card.historyTruncated && (
        <Text style={s.caption}>
          Showing the latest 100 of {card.historyTotal} responses in this period. Totals include
          every recorded response.
        </Text>
      )}
    </>
  );
}
