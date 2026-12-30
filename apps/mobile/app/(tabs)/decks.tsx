import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { categoryForDeck, scheduledReviewEnabled, type Deck } from '@recollect/contracts';
import { colors } from '../../src/brand';
import { dueDayLabel, nextDueByDeck, plural } from '../../src/forecast';
import { Icon } from '../../src/icon';
import { ArrivalGroup, Rise } from '../../src/motion';
import MarketplaceCatalog from '../../src/marketplace-catalog';
import { activeDeck, dueCards } from '../../src/repository';
import { CoverGrid, Shelf, ShelfDeck, type DeckStatus } from '../../src/shelf';
import StarterShelf from '../../src/starter-shelf';
import { useStore } from '../../src/store';
import { Button, Empty, Field, IconButton, Screen, Text, s } from '../../src/ui';

type Side = 'library' | 'discover';

export default function Library() {
  const params = useLocalSearchParams<{ side?: string }>();
  const [side, setSide] = useState<Side>(params.side === 'discover' ? 'discover' : 'library');
  // A link opens one side; afterwards the headings are in charge again.
  useEffect(() => {
    if (!params.side) return;
    setSide(params.side === 'discover' ? 'discover' : 'library');
    router.setParams({ side: undefined });
  }, [params.side]);
  return (
    <Screen
      heading={
        <View
          accessibilityRole="tablist"
          style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 18 }}
        >
          {(
            [
              ['library', 'Library'],
              ['discover', 'Discover'],
            ] as const
          ).map(([value, title]) => (
            <Text
              key={value}
              accessibilityRole="tab"
              accessibilityState={{ selected: side === value }}
              onPress={() => setSide(value)}
              style={[s.title, { paddingVertical: 4 }, side !== value && { color: colors.faint }]}
            >
              {title}
            </Text>
          ))}
        </View>
      }
      action={
        <IconButton
          icon="plus"
          label="New deck"
          size={26}
          onPress={() => router.push('/decks/new')}
        />
      }
    >
      {side === 'discover' ? (
        <MarketplaceCatalog />
      ) : (
        <ArrivalGroup>
          <Shelves />
        </ArrivalGroup>
      )}
    </Screen>
  );
}

function Shelves() {
  const { data } = useStore();
  const [search, setSearch] = useState('');
  const query = search.trim().toLocaleLowerCase();
  const due = dueCards(data);
  const next = nextDueByDeck(data);
  const tally = (cards: { deckId: string }[]) => {
    const counts = new Map<string, number>();
    for (const card of cards) counts.set(card.deckId, (counts.get(card.deckId) ?? 0) + 1);
    return counts;
  };
  const cardCounts = tally(data.cards);
  const dueCounts = tally(due);
  const decks = data.decks.filter((deck) =>
    [deck.name, deck.description].some((value) => value.toLocaleLowerCase().includes(query)),
  );
  const shelves = [
    ...(data.reviewSettings?.categories ?? []).map(({ id, name }) => ({ id, name })),
    { id: null, name: 'Everything else' },
  ]
    .map((shelf) => ({
      ...shelf,
      decks: decks.filter(
        (deck) => (categoryForDeck(data.reviewSettings, deck.id)?.id ?? null) === shelf.id,
      ),
    }))
    .filter((shelf) => shelf.decks.length);

  function standing(deck: Deck, index: number) {
    const cards = cardCounts.get(deck.id) ?? 0;
    const waiting = dueCounts.get(deck.id) ?? 0;
    const paused = !activeDeck(deck) || !scheduledReviewEnabled(data.reviewSettings, deck.id);
    const at = next.get(deck.id);
    const text = plural(cards, 'card');
    const status: DeckStatus = waiting
      ? { strong: waiting + ' due', text }
      : { text: (paused ? 'Paused\n' : at ? dueDayLabel(at) + '\n' : '') + text };
    const note = deck.version === 0 ? 'On this device' : undefined;
    return (
      <Rise key={deck.id} index={index}>
        <ShelfDeck
          deck={deck}
          width={100}
          height={140}
          status={status}
          note={note}
          label={[
            'Open ' + deck.name,
            text,
            paused
              ? 'reviews paused'
              : waiting
                ? waiting + ' due'
                : at
                  ? 'next review ' + dueDayLabel(at)
                  : '',
            note,
          ]
            .filter(Boolean)
            .join(', ')}
          onPress={() => router.push({ pathname: '/decks/[id]', params: { id: deck.id } })}
        />
      </Rise>
    );
  }

  if (!data.decks.length)
    return (
      <>
        <Empty
          title="Your shelf is empty"
          detail="Every deck you make or download gets a cover and stands here. Start with one of these, or pick your own subject."
        />
        <StarterShelf width={132} />
        <View style={{ gap: 10 }}>
          <Button
            title="Create your first deck"
            icon="plus"
            onPress={() => router.navigate('/generate')}
          />
          <Button
            title="Browse ready-made decks"
            variant="secondary"
            onPress={() => router.setParams({ side: 'discover' })}
          />
        </View>
      </>
    );
  return (
    <>
      <View style={[s.row, { gap: 8, marginTop: -10 }]}>
        <View style={{ flex: 1 }}>
          <Field
            label="Search decks"
            hideLabel
            icon="search"
            placeholder={'Search ' + plural(data.decks.length, 'deck')}
            value={search}
            onChangeText={setSearch}
            autoCorrect={false}
            returnKeyType="search"
            clearButtonMode="while-editing"
          />
        </View>
        <IconButton
          icon="sliders"
          label="Categories and review rules"
          background={colors.surface}
          onPress={() => router.push('/categories')}
        />
      </View>
      {query || shelves.length < 2
        ? !!decks.length && <CoverGrid>{decks.map(standing)}</CoverGrid>
        : shelves.map((shelf) => {
            const waiting = shelf.decks.reduce(
              (total, deck) => total + (dueCounts.get(deck.id) ?? 0),
              0,
            );
            return (
              <View key={shelf.id ?? 'uncategorized'} style={{ gap: 10 }}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    'Open ' +
                    shelf.name +
                    ', ' +
                    plural(shelf.decks.length, 'deck') +
                    ', ' +
                    waiting +
                    ' due'
                  }
                  onPress={() =>
                    router.push({
                      pathname: '/categories/[id]',
                      params: { id: shelf.id ?? 'uncategorized' },
                    })
                  }
                  style={({ pressed }) => [s.between, { minHeight: 32 }, pressed && s.pressed]}
                >
                  <Text style={[s.sectionTitle, { flexShrink: 1 }]}>{shelf.name}</Text>
                  <View style={[s.row, { gap: 4 }]}>
                    {!!waiting && <Text style={s.body}>{waiting} due</Text>}
                    <Icon name="forward" size={16} color={colors.faint} />
                  </View>
                </Pressable>
                <Shelf>{shelf.decks.map(standing)}</Shelf>
              </View>
            );
          })}
      {!decks.length && (
        <Empty
          title="No decks found"
          detail="Try another name or subject."
          action={
            <Button
              title="Clear search"
              variant="secondary"
              size="compact"
              onPress={() => setSearch('')}
            />
          }
        />
      )}
    </>
  );
}
