import React, { useEffect, useState } from 'react';
import { Alert, Image, Pressable, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useStore } from '../../src/store';
import { activeDeck, deckContent, dueCards } from '../../src/repository';
import DeckForm from '../../src/deck-form';
import { coverFor } from '../../src/covers';
import { CoverArt, useDeckPhoto } from '../../src/deck-cover';
import { nextDueByDeck, nextReviewText, plural } from '../../src/forecast';
import { Icon } from '../../src/icon';
import { Land } from '../../src/motion';
import DeckSharing from '../../src/deck-sharing';
import DeckMarketplace from '../../src/deck-marketplace';
import { DeckCategoryPicker } from '../../src/review-settings-ui';
import { scheduledReviewEnabled } from '@recollect/contracts';
import {
  Back,
  Button,
  Empty,
  Field,
  IconButton,
  Panel,
  Row,
  Screen,
  colors,
  reportError,
  s,
  Text,
} from '../../src/ui';

export default function DeckDetail() {
  const { id, arrived } = useLocalSearchParams<{ id: string; arrived?: string }>();
  const { data, mutate } = useStore();
  const [editing, setEditing] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [visibleCount, setVisibleCount] = useState(20);
  useEffect(() => {
    setVisibleCount(20);
    setSearch('');
    setSettingsOpen(false);
    setEditing(false);
  }, [id]);
  function searchCards(value: string) {
    setSearch(value);
    setVisibleCount(20);
  }
  const deck = data.decks.find((item) => item.id === id);
  const { photo, onError } = useDeckPhoto(deck?.imageDataUrl);
  if (!deck)
    return (
      <Screen leading={<Back label="Library" onPress={() => router.dismissTo('/decks')} />}>
        <Empty
          title="This deck is unavailable"
          detail="It may have been removed on another device."
        />
      </Screen>
    );
  const cards = data.cards.filter((card) => card.deckId === deck.id);
  const due = dueCards(data).filter((card) => card.deckId === deck.id);
  const dueIds = new Set(due.map((card) => card.id));
  const query = search.trim().toLocaleLowerCase();
  const filtered = cards.filter((card) =>
    [card.front, card.back, ...card.tags].some((value) =>
      value.toLocaleLowerCase().includes(query),
    ),
  );
  const add = () =>
    router.push({ pathname: '/cards/[id]', params: { id: 'new', deckId: deck.id } });
  const generate = () =>
    router.dismissTo({ pathname: '/generate', params: { deckId: deck.id, fromDeck: 'true' } });
  function deleteDeck() {
    const displayed = deck;
    if (!displayed) return;
    Alert.alert(
      'Delete ' + displayed.name + '?',
      'The deck and its cards will be removed from your library and synchronized to your account. Any published marketplace snapshot stays published until you unpublish it in Library → Discover → My publications. Other people’s downloaded copies stay in their libraries.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete deck',
          style: 'destructive',
          onPress: () => {
            void mutate((repo) => repo.remove('deck', displayed.id, displayed))
              .then(() => router.dismissTo('/decks'))
              .catch(reportError);
          },
        },
      ],
    );
  }
  const cover = coverFor(deck);
  const scheduled = activeDeck(deck) && scheduledReviewEnabled(data.reviewSettings, deck.id);
  const next = nextDueByDeck(data).get(deck.id);
  return (
    <Screen
      cover={cover.palette}
      title={deck.name}
      leading={
        <View style={[s.between, { marginRight: -10 }]}>
          <Back
            label="Library"
            color={cover.palette.text}
            onPress={() => router.dismissTo('/decks')}
          />
          <IconButton
            icon={settingsOpen ? 'close' : 'more'}
            label="Deck options"
            color={cover.palette.text}
            expanded={settingsOpen}
            onPress={() => {
              setSettingsOpen((open) => !open);
              setEditing(false);
            }}
          />
        </View>
      }
      art={
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 16 }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text
              style={{ fontSize: 22, lineHeight: 28, fontWeight: '700', color: cover.palette.text }}
            >
              {scheduled
                ? due.length
                  ? due.length + ' due'
                  : next
                    ? nextReviewText(next)
                    : 'Nothing due'
                : 'Reviews paused'}
            </Text>
            <Text style={[s.body, { color: cover.palette.text }]}>
              {plural(cards.length, 'card')}
              {deck.version === 0 ? ', saved on this device' : ''}
            </Text>
          </View>
          {/* A deck that was just made or downloaded sets its drawing down once. */}
          <Land play={arrived === 'true'}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Change deck image"
              onPress={() => {
                setSettingsOpen(true);
                setEditing(true);
              }}
              style={({ pressed }) => pressed && s.pressed}
            >
              {photo ? (
                <Image
                  source={{ uri: photo }}
                  accessible={false}
                  onError={onError}
                  style={{ width: 150, height: 100, borderRadius: 6 }}
                />
              ) : (
                <CoverArt cover={cover} width={150} />
              )}
            </Pressable>
          </Land>
        </View>
      }
      footer={
        <View style={[s.row, { gap: 8 }]}>
          <View style={{ flex: 1 }}>
            <Button title="Add card" icon="plus" size="compact" variant="secondary" onPress={add} />
          </View>
          <View style={{ flex: 1 }}>
            <Button
              title="Suggest cards"
              icon="spark"
              size="compact"
              variant="secondary"
              onPress={generate}
            />
          </View>
        </View>
      }
    >
      {settingsOpen && (
        <Panel>
          {editing ? (
            <>
              <DeckForm deck={deck} complete={() => setEditing(false)} />
              <Button
                title="Cancel editing"
                variant="ghost"
                size="compact"
                onPress={() => setEditing(false)}
              />
            </>
          ) : (
            <View style={s.list}>
              <Row icon="pencil" title="Edit deck details" onPress={() => setEditing(true)} />
              <Row
                icon={activeDeck(deck) ? 'pause' : 'today'}
                title={activeDeck(deck) ? 'Pause daily reviews' : 'Resume daily reviews'}
                detail={
                  activeDeck(deck)
                    ? 'Included in your daily review queue.'
                    : 'Daily reviews are paused. You can still practice.'
                }
                onPress={() =>
                  void mutate((repo) =>
                    repo.saveDeck(
                      {
                        ...deckContent(deck),
                        isSilenced: activeDeck(deck),
                        silencedUntil: null,
                      },
                      deck,
                    ),
                  ).catch(reportError)
                }
              />
              <Row
                icon="progress"
                title="Deck insights"
                detail="What is sticking and what is not."
                onPress={() => router.push({ pathname: '/insights', params: { deckId: deck.id } })}
              />
              <DeckSharing key={deck.id} deckId={deck.id} />
              <DeckMarketplace key={'marketplace:' + deck.id} deckId={deck.id} />
              <View style={{ gap: 20, paddingTop: 18 }}>
                <DeckCategoryPicker key={deck.id} deckId={deck.id} />
                <Button title="Delete deck" variant="danger" size="compact" onPress={deleteDeck} />
              </View>
            </View>
          )}
        </Panel>
      )}
      {cards.length > 0 && (
        <View style={{ gap: 10 }}>
          {due.length > 0 && (
            <Button
              title={'Review ' + due.length + ' due'}
              onPress={() =>
                router.push({
                  pathname: '/review',
                  params: { deckId: deck.id, practice: 'false' },
                })
              }
            />
          )}
          <Button
            title="Practice all cards"
            variant={due.length ? 'secondary' : 'primary'}
            onPress={() =>
              router.push({
                pathname: '/review',
                params: { deckId: deck.id, practice: 'true' },
              })
            }
          />
          <Text style={[s.caption, { textAlign: 'center' }]}>
            Practice includes cards that are not due yet.
          </Text>
        </View>
      )}
      {!!deck.description && <Description key={deck.id} text={deck.description} />}
      {cards.length > 0 && (
        <Field
          label="Search cards"
          hideLabel
          icon="search"
          placeholder={'Search ' + plural(cards.length, 'card')}
          value={search}
          onChangeText={searchCards}
          autoCorrect={false}
          returnKeyType="search"
          clearButtonMode="while-editing"
        />
      )}
      {!!filtered.length && (
        <View style={[s.list, { marginTop: -8 }]}>
          {filtered.slice(0, visibleCount).map((card) => (
            <Pressable
              key={card.id}
              accessibilityRole="button"
              accessibilityLabel={'Edit card: ' + card.front}
              onPress={() => router.push({ pathname: '/cards/[id]', params: { id: card.id } })}
              style={({ pressed }) => [s.listRow, pressed && s.pressed]}
            >
              <View style={{ flex: 1, gap: 4 }}>
                <Text numberOfLines={3} style={s.rowTitle}>
                  {card.front}
                </Text>
                <Text numberOfLines={2} style={s.body}>
                  {card.back}
                </Text>
                <Text style={s.caption}>
                  {card.schedule.phase === 'new'
                    ? 'New card'
                    : dueIds.has(card.id)
                      ? 'Due now'
                      : 'Next review ' + new Date(card.schedule.dueAt).toLocaleDateString()}
                  {card.aiGenerated ? ' · AI assisted' : ''}
                </Text>
              </View>
              <Icon name="forward" size={18} color={colors.faint} />
            </Pressable>
          ))}
        </View>
      )}
      {filtered.length > 20 && (
        <View style={{ gap: 10 }}>
          <Text style={s.caption}>
            Showing {Math.min(visibleCount, filtered.length)} of {filtered.length} cards
          </Text>
          {visibleCount < filtered.length && (
            <Button
              title="Show more cards"
              variant="secondary"
              size="compact"
              onPress={() => setVisibleCount((count) => count + 20)}
            />
          )}
        </View>
      )}
      {!filtered.length && (
        <Empty
          title={
            query
              ? 'No cards found'
              : arrived
                ? 'On your shelf. Now the first card.'
                : 'Add your first card'
          }
          detail={
            query
              ? 'Try a different question, answer or tag.'
              : 'Start with a question you want to remember, or let AI suggest a few.'
          }
          action={
            query ? (
              <Button title="Clear search" variant="secondary" onPress={() => searchCards('')} />
            ) : (
              <Button title="Suggest cards" variant="secondary" onPress={generate} />
            )
          }
        />
      )}
    </Screen>
  );
}

function Description({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Text
      numberOfLines={open ? undefined : 2}
      style={s.body}
      onPress={() => setOpen((value) => !value)}
    >
      {text}
    </Text>
  );
}
