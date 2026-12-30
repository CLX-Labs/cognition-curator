import React, { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { scheduledReviewEnabled, type Card } from '@recollect/contracts';
import { coverFor } from '../../src/covers';
import { useDeckActions } from '../../src/deck-actions';
import { CoverArt, useDeckPhoto } from '../../src/deck-cover';
import { dueDayLabel, nextDueByDeck, plural } from '../../src/forecast';
import { Icon } from '../../src/icon';
import { Land } from '../../src/motion';
import { activeDeck, dueCards } from '../../src/repository';
import { useStore } from '../../src/store';
import { Button, Empty, Screen, Text } from '../../src/ui';
import { useSharedStyles } from '../../src/shared-styles';
import { createStyles, useColors } from '../../src/theme';

const PAGE = 40;

/** How far off a card's next review is, in as few characters as possible. */
function distance(card: Card, due: boolean) {
  if (card.schedule.phase === 'new') return 'new';
  if (due) return 'now';
  const days = Math.max(1, Math.round((Date.parse(card.schedule.dueAt) - Date.now()) / 86_400_000));
  return days < 14
    ? days + 'd'
    : days < 70
      ? Math.round(days / 7) + 'w'
      : Math.round(days / 30) + 'mo';
}

export default function DeckDetail() {
  const { id, arrived } = useLocalSearchParams<{ id: string; arrived?: string }>();
  return <DeckPage key={id} id={id} arrived={arrived === 'true'} />;
}

function DeckPage({ id, arrived }: { id: string; arrived: boolean }) {
  const colors = useColors();
  const s = useSharedStyles();
  const styles = useStyles();
  const { data } = useStore();
  const actions = useDeckActions();
  const [search, setSearch] = useState('');
  const [visible, setVisible] = useState(PAGE);
  const deck = data.decks.find((item) => item.id === id);
  const { photo, onError } = useDeckPhoto(deck?.imageDataUrl);
  if (!deck)
    return (
      <Screen>
        <Empty
          title="This deck is unavailable"
          detail="It may have been removed on another device."
          art={<Icon name="library" size={56} color={colors.bar} />}
        />
      </Screen>
    );
  const cards = data.cards.filter((card) => card.deckId === deck.id);
  const due = new Set(
    dueCards(data)
      .filter((card) => card.deckId === deck.id)
      .map((card) => card.id),
  );
  const query = search.trim().toLocaleLowerCase();
  const filtered = cards.filter((card) =>
    [card.front, card.back, ...card.tags].some((value) =>
      value.toLocaleLowerCase().includes(query),
    ),
  );
  const cover = coverFor(deck);
  const { palette } = cover;
  const scheduled = activeDeck(deck) && scheduledReviewEnabled(data.reviewSettings, deck.id);
  const next = nextDueByDeck(data).get(deck.id);
  const add = () =>
    router.push({ pathname: '/cards/[id]', params: { id: 'new', deckId: deck.id } });
  const suggest = () =>
    router.dismissTo({ pathname: '/generate', params: { deckId: deck.id, fromDeck: 'true' } });
  return (
    <Screen
      name={deck.name}
      cover={palette}
      search={cards.length > 6 ? { placeholder: 'Cards', onChange: setSearch } : undefined}
      right={[
        {
          label: 'Add cards',
          icon: 'plus',
          menu: [
            {
              items: [
                { title: 'Write a card', icon: 'pencil', onPress: add },
                { title: 'Suggest cards', icon: 'spark', onPress: suggest },
              ],
            },
          ],
        },
        {
          label: 'Deck options',
          icon: 'more',
          menu: actions.menu(deck, { onDeleted: () => router.dismissTo('/decks') }),
        },
      ]}
      art={
        <View style={{ gap: 12 }}>
          <Text accessibilityRole="header" style={[s.poster, { color: palette.text }]}>
            {deck.name}
          </Text>
          <View style={styles.facts}>
            <View style={styles.numbers}>
              {scheduled && due.size > 0 && (
                <Fact value={due.size} label="due" color={palette.text} />
              )}
              <Fact
                value={cards.length}
                label={cards.length === 1 ? 'card' : 'cards'}
                color={palette.text}
              />
            </View>
            {/* A deck that was just made or downloaded sets its drawing down once. */}
            <Land play={arrived}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Change cover"
                onPress={() => router.push({ pathname: '/decks/edit', params: { id: deck.id } })}
                style={({ pressed }) => pressed && s.pressed}
              >
                {photo ? (
                  <Image
                    source={{ uri: photo }}
                    accessible={false}
                    onError={onError}
                    style={{ width: 150, height: 100, borderRadius: 10 }}
                  />
                ) : (
                  <CoverArt cover={cover} width={160} />
                )}
              </Pressable>
            </Land>
          </View>
          {(!scheduled || (!due.size && next) || deck.version === 0) && (
            <View style={[s.row, { gap: 6 }]}>
              <Icon
                name={!scheduled ? 'pause' : deck.version === 0 ? 'offline' : 'again'}
                size={15}
                color={palette.text}
              />
              <Text style={{ fontSize: 15, fontWeight: '600', color: palette.text }}>
                {!scheduled
                  ? 'Reviews paused'
                  : !due.size && next
                    ? dueDayLabel(next)
                    : 'Saved on this device'}
              </Text>
            </View>
          )}
        </View>
      }
    >
      {cards.length > 0 && (
        <View style={{ gap: 10 }}>
          {due.size > 0 && (
            <Button
              title={'Review ' + due.size}
              label={'Review ' + due.size + ' due'}
              icon="play"
              onPress={() => actions.study(deck, false)}
            />
          )}
          <Button
            title="Practice all cards"
            icon="today"
            variant={due.size ? 'secondary' : 'primary'}
            onPress={() => actions.study(deck, true)}
          />
        </View>
      )}
      {!!deck.description && <Description text={deck.description} />}
      {!!filtered.length && (
        <View>
          {filtered.slice(0, visible).map((card) => {
            const when = distance(card, due.has(card.id));
            const waiting = when === 'now';
            return (
              <Pressable
                key={card.id}
                accessibilityRole="button"
                accessibilityLabel={
                  'Edit card: ' +
                  card.front +
                  ', ' +
                  (waiting
                    ? 'due now'
                    : when === 'new'
                      ? 'new'
                      : 'next review ' + new Date(card.schedule.dueAt).toLocaleDateString()) +
                  (card.aiGenerated ? ', AI assisted' : '')
                }
                onPress={() => router.push({ pathname: '/cards/[id]', params: { id: card.id } })}
                style={({ pressed }) => [s.listRow, pressed && s.pressed]}
              >
                <Text numberOfLines={1} style={[s.label, { flex: 1 }]}>
                  {card.front}
                </Text>
                {card.aiGenerated && <Icon name="spark" size={13} color={colors.faint} />}
                <View style={[styles.when, waiting && { backgroundColor: palette.ground }]}>
                  <Text style={[styles.whenText, waiting && { color: palette.text }]}>{when}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      )}
      {visible < filtered.length && (
        <Button
          title={filtered.length - visible + ' more'}
          label={'Show more of ' + plural(filtered.length, 'card')}
          variant="secondary"
          onPress={() => setVisible((count) => count + PAGE)}
        />
      )}
      {!filtered.length &&
        (query ? (
          <Empty title="No cards found" />
        ) : (
          <Empty
            title="Add your first card"
            action={
              <View style={{ gap: 10 }}>
                <Button title="Suggest cards" icon="spark" onPress={suggest} />
                <Button title="Write a card" icon="pencil" variant="secondary" onPress={add} />
              </View>
            }
          />
        ))}
    </Screen>
  );
}

function Fact({ value, label, color }: { value: number; label: string; color: string }) {
  const s = useSharedStyles();
  return (
    <View accessible accessibilityLabel={value + ' ' + label}>
      <Text allowFontScaling={false} style={[s.metric, { color }]}>
        {value}
      </Text>
      <Text style={{ fontSize: 15, lineHeight: 19, fontWeight: '600', color }}>{label}</Text>
    </View>
  );
}

function Description({ text }: { text: string }) {
  const s = useSharedStyles();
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

const useStyles = createStyles((colors) => ({
  facts: { flexDirection: 'row', alignItems: 'flex-end', gap: 16 },
  numbers: { flex: 1, flexDirection: 'row', gap: 22 },
  when: {
    minWidth: 40,
    alignItems: 'center',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: colors.surface,
  },
  whenText: { fontSize: 13, lineHeight: 17, fontWeight: '700', color: colors.muted },
}));
