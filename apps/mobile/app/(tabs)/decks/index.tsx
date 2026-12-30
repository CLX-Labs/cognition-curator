import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { categoryForDeck, scheduledReviewEnabled, type Deck } from '@recollect/contracts';
import { gutter } from '../../../src/brand';
import { ContextMenu } from '../../../src/context-menu';
import { useDeckActions } from '../../../src/deck-actions';
import { dueDayLabel, nextDueByDeck, plural } from '../../../src/forecast';
import { Icon } from '../../../src/icon';
import MarketplaceCatalog from '../../../src/marketplace-catalog';
import { ArrivalGroup, Rise } from '../../../src/motion';
import { activeDeck, dueCards } from '../../../src/repository';
import { CoverGrid, ShelfDeck, type CoverMark } from '../../../src/shelf';
import { useStore } from '../../../src/store';
import { Button, Choices, Empty, Screen, SyncNotice, Text } from '../../../src/ui';
import { useSharedStyles } from '../../../src/shared-styles';
import { useColors } from '../../../src/theme';

type Side = 'library' | 'discover';

export default function Library() {
  const params = useLocalSearchParams<{ side?: string }>();
  const { sync, syncState } = useStore();
  const [side, setSide] = useState<Side>(params.side === 'discover' ? 'discover' : 'library');
  const [search, setSearch] = useState('');
  const [revision, setRevision] = useState(0);
  // A link opens one side; afterwards the control is in charge again.
  useEffect(() => {
    if (!params.side) return;
    setSide(params.side === 'discover' ? 'discover' : 'library');
    router.setParams({ side: undefined });
  }, [params.side]);
  const discover = side === 'discover';
  return (
    <Screen
      large
      title="Library"
      right={[
        {
          label: 'Categories and review rules',
          icon: 'sliders',
          onPress: () => router.push('/categories'),
        },
        { label: 'New deck', icon: 'plus', onPress: () => router.push('/decks/new') },
      ]}
      search={{ placeholder: discover ? 'Find something to learn' : 'Decks', onChange: setSearch }}
      refresh={{
        busy: !discover && syncState === 'syncing',
        run: () => (discover ? setRevision((value) => value + 1) : void sync()),
      }}
    >
      <Choices<Side>
        label="Library or Discover"
        options={[
          { value: 'library', title: 'My decks' },
          { value: 'discover', title: 'Discover' },
        ]}
        selected={side}
        onSelect={setSide}
      />
      {discover ? (
        <MarketplaceCatalog search={search} revision={revision} />
      ) : (
        <>
          <SyncNotice />
          <ArrivalGroup>
            <Shelves search={search} onDiscover={() => setSide('discover')} />
          </ArrivalGroup>
        </>
      )}
    </Screen>
  );
}

function Shelves({ search, onDiscover }: { search: string; onDiscover(): void }) {
  const colors = useColors();
  const s = useSharedStyles();
  const { data } = useStore();
  const actions = useDeckActions();
  const query = search.trim().toLocaleLowerCase();
  const next = nextDueByDeck(data);
  const tally = (cards: { deckId: string }[]) => {
    const counts = new Map<string, number>();
    for (const card of cards) counts.set(card.deckId, (counts.get(card.deckId) ?? 0) + 1);
    return counts;
  };
  const cardCounts = tally(data.cards);
  const dueCounts = tally(dueCards(data));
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

  function standing(deck: Deck, width: number, index: number) {
    const waiting = dueCounts.get(deck.id) ?? 0;
    const paused = !activeDeck(deck) || !scheduledReviewEnabled(data.reviewSettings, deck.id);
    const local = deck.version === 0;
    const at = next.get(deck.id);
    const mark: CoverMark | undefined = waiting
      ? { count: waiting }
      : paused
        ? { icon: 'pause' }
        : local
          ? { icon: 'offline' }
          : undefined;
    return (
      <Rise key={deck.id} index={index}>
        <ContextMenu groups={actions.menu(deck)}>
          <ShelfDeck
            deck={deck}
            width={width}
            mark={mark}
            label={[
              'Open ' + deck.name,
              plural(cardCounts.get(deck.id) ?? 0, 'card'),
              paused
                ? 'reviews paused'
                : waiting
                  ? waiting + ' due'
                  : at
                    ? 'next review ' + dueDayLabel(at)
                    : '',
              local ? 'on this device' : '',
            ]
              .filter(Boolean)
              .join(', ')}
            onPress={() => router.push({ pathname: '/decks/[id]', params: { id: deck.id } })}
          />
        </ContextMenu>
      </Rise>
    );
  }

  if (!data.decks.length)
    return (
      <Empty
        title="Your shelf is empty"
        art={<Icon name="library" size={64} color={colors.bar} />}
        action={
          <View style={{ gap: 10 }}>
            <Button
              title="Create a deck"
              icon="spark"
              onPress={() => router.navigate('/generate')}
            />
            <Button title="Browse decks" icon="external" variant="secondary" onPress={onDiscover} />
          </View>
        }
      />
    );
  if (!decks.length)
    return (
      <Empty title="No decks found" art={<Icon name="library" size={56} color={colors.bar} />} />
    );
  if (query || shelves.length < 2) return <CoverGrid items={decks} render={standing} />;
  return shelves.map((shelf) => {
    const waiting = shelf.decks.reduce((total, deck) => total + (dueCounts.get(deck.id) ?? 0), 0);
    return (
      <View key={shelf.id ?? 'uncategorized'} style={{ gap: 12 }}>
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
          style={({ pressed }) => [styles.heading, pressed && s.pressed]}
        >
          <Text style={[s.sectionTitle, { flexShrink: 1 }]}>{shelf.name}</Text>
          <Icon name="forward" size={14} color={colors.faint} weight="bold" />
        </Pressable>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ marginHorizontal: -gutter, marginVertical: -SHADOW }}
          contentContainerStyle={{ paddingHorizontal: gutter, paddingVertical: SHADOW, gap: 16 }}
        >
          {shelf.decks.map((deck, index) => standing(deck, 132, index))}
        </ScrollView>
      </View>
    );
  });
}

/** Room for the covers' shadows and corner marks inside a shelf that scrolls sideways. */
const SHADOW = 16;

const styles = StyleSheet.create({
  heading: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 32 },
});
