import React from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import type { Deck } from '@recollect/contracts';
import Avatar from '../../../src/avatar';
import { dueForecast, nextDueByDeck, plural } from '../../../src/forecast';
import { PressScale } from '../../../src/motion';
import { useProfile } from '../../../src/profile';
import { dueCards } from '../../../src/repository';
import { CoverCarousel, ShelfDeck } from '../../../src/shelf';
import StarterCarousel from '../../../src/starter-shelf';
import { useStore } from '../../../src/store';
import { Button, Screen, SyncNotice } from '../../../src/ui';
import { WeekStrip } from '../../../src/week-strip';

/** What to do now, on one page: the covers with cards waiting, the week, and one button. */
export default function Today() {
  const { data } = useStore();
  const { profile } = useProfile();
  const name = profile.name.split(' ')[0];
  const due = dueCards(data);
  const next = nextDueByDeck(data);
  const counts = (deck: Deck) => ({
    cards: data.cards.filter((card) => card.deckId === deck.id).length,
    due: due.filter((card) => card.deckId === deck.id).length,
  });
  const decks = data.decks
    .map((deck) => ({ id: deck.id, deck, ...counts(deck) }))
    .filter((item) => !due.length || item.due)
    .sort(
      (a, b) =>
        b.due - a.due ||
        (next.get(a.id) ?? Infinity) - (next.get(b.id) ?? Infinity) ||
        a.deck.name.localeCompare(b.deck.name),
    )
    .slice(0, 20);
  const firstRun = !data.decks.length;
  return (
    <Screen
      fixed
      large
      title={
        firstRun
          ? 'Pick a first deck'
          : due.length || !data.cards.length
            ? 'Hi' + (name ? ', ' + name : '')
            : 'All caught up'
      }
      avatar={
        <PressScale
          accessibilityRole="button"
          accessibilityLabel="Your account"
          onPress={() => router.navigate('/profile')}
          style={styles.avatar}
        >
          <Avatar name={profile.name} photoDataUrl={profile.photoDataUrl} size={36} />
        </PressScale>
      }
    >
      <SyncNotice />
      {firstRun ? (
        <>
          <StarterCarousel />
          <View style={styles.actions}>
            <Button
              title="My own topic"
              icon="spark"
              onPress={() => router.navigate('/generate')}
            />
            <Button
              title="Browse decks"
              icon="external"
              variant="secondary"
              onPress={() => router.navigate({ pathname: '/decks', params: { side: 'discover' } })}
            />
          </View>
        </>
      ) : (
        <>
          <CoverCarousel
            items={decks}
            render={({ deck, cards, due: waiting }, size) => (
              <ShelfDeck
                deck={deck}
                {...size}
                mark={waiting ? { count: waiting } : undefined}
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
            )}
          />
          {!!data.cards.length && <WeekStrip days={dueForecast(data)} />}
          <View style={styles.actions}>
            {due.length ? (
              <Button
                title={'Review ' + due.length}
                label={'Review ' + plural(due.length, 'card')}
                icon="play"
                onPress={() => router.push('/review')}
              />
            ) : data.cards.length ? (
              <Button
                title="Practice"
                icon="play"
                variant="secondary"
                onPress={() => router.push({ pathname: '/review', params: { practice: 'true' } })}
              />
            ) : (
              <Button
                title="Add a card"
                icon="plus"
                onPress={() =>
                  router.push({
                    pathname: '/cards/[id]',
                    params: { id: 'new', deckId: decks[0]!.id },
                  })
                }
              />
            )}
          </View>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  avatar: { width: 36, height: 36, borderRadius: 18 },
  actions: { gap: 10, paddingTop: 18, paddingBottom: 14 },
});
