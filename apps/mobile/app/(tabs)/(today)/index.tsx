import React, { useMemo } from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import type { Deck } from '@recollect/contracts';
import Avatar from '../../src/avatar';
import { colors } from '../../src/brand';
import {
  dueDayLabel,
  dueForecast,
  nextDueByDeck,
  nextReviewText,
  plural,
} from '../../src/forecast';
import { ArrivalGroup, GrowUp, Rise } from '../../src/motion';
import { useProfile } from '../../src/profile';
import { ReleaseStamp } from '../../src/release-panel';
import { dueCards, type LocalSnapshot } from '../../src/repository';
import { Shelf, ShelfDeck } from '../../src/shelf';
import StarterShelf from '../../src/starter-shelf';
import { useStore } from '../../src/store';
import { Button, Row, Screen, Text, s } from '../../src/ui';

export default function Today() {
  const { data } = useStore();
  const { profile } = useProfile();
  const { width } = useWindowDimensions();
  const coverWidth = Math.min(252, Math.round(width * 0.65));
  const due = dueCards(data);
  const today = new Date().toDateString();
  const reviewedToday = data.reviews.filter(
    (review) => new Date(review.reviewedAt).toDateString() === today,
  ).length;
  const name = profile.name.split(' ')[0];
  const next = nextDueByDeck(data);
  const soonest = Math.min(...next.values());
  const counts = (deck: Deck) => ({
    cards: data.cards.filter((card) => card.deckId === deck.id).length,
    due: due.filter((card) => card.deckId === deck.id).length,
  });
  const decks = data.decks
    .map((deck) => ({ deck, ...counts(deck) }))
    .filter((item) => !due.length || item.due)
    .sort(
      (a, b) =>
        b.due - a.due ||
        (next.get(a.deck.id) ?? Infinity) - (next.get(b.deck.id) ?? Infinity) ||
        a.deck.name.localeCompare(b.deck.name),
    )
    .slice(0, 20);
  const firstRun = !data.decks.length;
  return (
    <Screen
      title={(firstRun ? 'Welcome' : 'Hi') + (name ? ', ' + name : '')}
      subtitle={
        firstRun
          ? 'Start with something you want to remember.'
          : due.length
            ? 'Pick a deck, or review everything below.'
            : !data.cards.length
              ? 'Your deck is ready for its first cards.'
              : Number.isFinite(soonest)
                ? 'All caught up. ' + nextReviewText(soonest) + '.'
                : 'All caught up. Practice any deck whenever you like.'
      }
      action={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open your account"
          onPress={() => router.navigate('/profile')}
          style={({ pressed }) => [
            { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
            pressed && s.pressed,
          ]}
        >
          <Avatar name={profile.name} photoDataUrl={profile.photoDataUrl} size={40} />
        </Pressable>
      }
    >
      {firstRun ? (
        <FirstDeck coverWidth={coverWidth} />
      ) : (
        <>
          <ArrivalGroup>
            <Shelf gap={14} snap={coverWidth + 14}>
              {decks.map(({ deck, cards, due: waiting }, index) => (
                <Rise key={deck.id} index={index}>
                  <ShelfDeck
                    deck={deck}
                    width={coverWidth}
                    height={Math.round(coverWidth * 1.28)}
                    status={
                      waiting
                        ? { strong: waiting + ' due', text: 'of ' + plural(cards, 'card') }
                        : {
                            strong: next.has(deck.id) ? dueDayLabel(next.get(deck.id)!) : undefined,
                            text: cards ? plural(cards, 'card') : 'No cards yet',
                          }
                    }
                    label={
                      waiting
                        ? `Review ${deck.name}, ${waiting} of ${plural(cards, 'card')} due`
                        : `Open ${deck.name}, ${plural(cards, 'card')}`
                    }
                    onPress={() =>
                      waiting
                        ? router.push({
                            pathname: '/review',
                            params: { deckId: deck.id, practice: 'false' },
                          })
                        : router.push({ pathname: '/decks/[id]', params: { id: deck.id } })
                    }
                  />
                </Rise>
              ))}
            </Shelf>
          </ArrivalGroup>
          {!due.length &&
            (data.cards.length ? (
              <Button
                title="Practice all cards"
                variant="secondary"
                onPress={() => router.push({ pathname: '/review', params: { practice: 'true' } })}
              />
            ) : (
              <Button
                title="Add your first card"
                icon="plus"
                onPress={() =>
                  router.push({
                    pathname: '/cards/[id]',
                    params: { id: 'new', deckId: decks[0]!.deck.id },
                  })
                }
              />
            ))}
          {!!data.cards.length && <Forecast data={data} reviewedToday={reviewedToday} />}
        </>
      )}
      <ReleaseStamp />
    </Screen>
  );
}

function Forecast({ data, reviewedToday }: { data: LocalSnapshot; reviewedToday: number }) {
  const days = dueForecast(data);
  const highest = Math.max(1, ...days.map((day) => day.count));
  return (
    <View style={{ gap: 10 }}>
      <View style={s.between}>
        <Text accessibilityRole="header" style={s.sectionTitle}>
          Next 7 days
        </Text>
        <Text style={s.body}>cards due</Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 7 }}>
        {days.map(({ date, count }, index) => (
          <View
            key={date.getTime()}
            accessible
            accessibilityLabel={
              (index ? date.toLocaleDateString(undefined, { weekday: 'long' }) : 'Today') +
              ', ' +
              plural(count, 'card') +
              ' due'
            }
            style={{ flex: 1, alignItems: 'center' }}
          >
            <GrowUp
              height={count ? Math.max(6, (count / highest) * 40) : 2}
              track={40}
              index={index}
            >
              <View
                style={{
                  flex: 1,
                  borderRadius: 4,
                  backgroundColor: index ? colors.bar : colors.ink,
                }}
              />
            </GrowUp>
            <Text
              maxFontSizeMultiplier={1.3}
              style={{
                fontSize: 14.5,
                lineHeight: 19,
                marginTop: 5,
                fontWeight: index ? '500' : '700',
              }}
            >
              {count}
            </Text>
            <Text
              maxFontSizeMultiplier={1.3}
              numberOfLines={1}
              style={{ fontSize: 14, lineHeight: 18, color: colors.muted }}
            >
              {date.toLocaleDateString(undefined, { weekday: 'short' })}
            </Text>
          </View>
        ))}
      </View>
      {!!reviewedToday && (
        <Text style={s.body}>{plural(reviewedToday, 'card')} reviewed today.</Text>
      )}
    </View>
  );
}

function FirstDeck({ coverWidth }: { coverWidth: number }) {
  return (
    <>
      <StarterShelf width={coverWidth} />
      <Button title="Create my own deck" icon="plus" onPress={() => router.navigate('/generate')} />
      <View style={s.list}>
        <Row
          icon="library"
          title="Browse ready-made decks"
          detail="Free starter decks and decks people share."
          onPress={() => router.navigate({ pathname: '/decks', params: { side: 'discover' } })}
        />
        <Row
          icon="pencil"
          title="Write cards yourself"
          detail="Name a deck, then add questions and answers."
          onPress={() => router.push('/decks/new')}
        />
      </View>
    </>
  );
}
