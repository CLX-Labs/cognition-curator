import React, { useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useStore } from '../../src/store';
import { categorySummary } from '../../src/category-model';
import { Icon } from '../../src/icon';
import { Sheet } from '../../src/sheet';
import { CoverGrid, ShelfDeck } from '../../src/shelf';
import { Button, Empty, Screen, Text, reportError } from '../../src/ui';
import { DeckCover } from '../../src/deck-cover';
import { nextReviewText, plural } from '../../src/forecast';
import { useActionScope } from '../../src/use-action-scope';
import { useSharedStyles } from '../../src/shared-styles';
import { useColors } from '../../src/theme';

export default function CategoryDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <CategoryDetailSession key={id} id={id} />;
}

function CategoryDetailSession({ id }: { id: string }) {
  const colors = useColors();
  const s = useSharedStyles();
  const { data, mutate, repository } = useStore();
  const actionScope = useActionScope(repository?.ownerId);
  const category = data.reviewSettings?.categories.find((item) => item.id === id);
  const uncategorized = id === 'uncategorized';
  const scope = uncategorized ? null : id;
  const summary = categorySummary(data, scope);
  const [assignOpen, setAssignOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const owner = repository?.ownerId;
  async function run(action: Parameters<typeof mutate>[0]) {
    const live = actionScope();
    if (!live() || saving.current) return;
    saving.current = true;
    setBusy(true);
    try {
      await mutate((repo) => {
        if (!live() || repo.ownerId !== owner) throw new Error('The signed-in account changed.');
        return action(repo);
      });
    } catch (error) {
      if (live()) reportError(error);
    } finally {
      if (live()) {
        saving.current = false;
        setBusy(false);
      }
    }
  }
  if (!category && !uncategorized)
    return (
      <Screen>
        <Empty
          title="Category unavailable"
          detail="It may have been removed on another device. Your decks are still in your library."
          art={<Icon name="library" size={56} color={colors.bar} />}
        />
      </Screen>
    );
  const paused = data.reviewSettings?.reviewEnabled === false || category?.reviewEnabled === false;
  const assigned = new Set(summary.decks.map((deck) => deck.id));
  const review = (practice: boolean) =>
    router.push({ pathname: '/review', params: { categoryId: id, practice: String(practice) } });
  return (
    <Screen
      large
      title={category?.name ?? 'Uncategorized'}
      right={
        category && [
          {
            label: 'Category options',
            icon: 'more',
            menu: [
              {
                items: [
                  {
                    title: 'New deck here',
                    icon: 'plus',
                    onPress: () =>
                      router.push({ pathname: '/decks/new', params: { categoryId: id } }),
                  },
                  { title: 'Choose decks', icon: 'library', onPress: () => setAssignOpen(true) },
                  {
                    title: 'Rules and name',
                    icon: 'sliders',
                    onPress: () =>
                      router.push({ pathname: '/categories/settings', params: { id } }),
                  },
                ],
              },
            ],
          },
        ]
      }
    >
      {paused ? (
        <View style={[s.row, { gap: 8 }]}>
          <Icon name="pause" size={16} />
          <Text style={s.label}>
            {data.reviewSettings?.reviewEnabled === false ? 'All reviews paused' : 'Paused'}
          </Text>
        </View>
      ) : (
        !summary.due.length &&
        summary.nextDue && <Text style={s.body}>{nextReviewText(summary.nextDue)}</Text>
      )}
      {!!summary.cards.length && (
        <View style={{ gap: 10 }}>
          {!paused && !!summary.due.length && (
            <Button
              title={'Review ' + summary.due.length}
              label={'Review ' + summary.due.length + ' due'}
              icon="play"
              onPress={() => review(false)}
            />
          )}
          <Button
            title="Practice all cards"
            icon="today"
            variant="secondary"
            onPress={() => review(true)}
          />
        </View>
      )}
      <CoverGrid
        items={summary.decks}
        render={(deck, width) => {
          const due = summary.due.filter((card) => card.deckId === deck.id).length;
          return (
            <ShelfDeck
              key={deck.id}
              deck={deck}
              width={width}
              mark={due ? { count: due } : undefined}
              label={
                'Open ' +
                deck.name +
                ', ' +
                plural(summary.cards.filter((card) => card.deckId === deck.id).length, 'card') +
                ', ' +
                due +
                ' due'
              }
              onPress={() => router.push({ pathname: '/decks/[id]', params: { id: deck.id } })}
            />
          );
        }}
      />
      {!summary.decks.length && (
        <Empty
          title="No decks here yet"
          art={<Icon name="library" size={56} color={colors.bar} />}
          action={
            category && (
              <Button title="Choose decks" icon="library" onPress={() => setAssignOpen(true)} />
            )
          }
        />
      )}
      <Sheet open={assignOpen} title="Choose decks" onClose={() => setAssignOpen(false)}>
        <Text style={s.caption}>
          A deck belongs to one category. Adding it here moves it; removing it makes it
          uncategorized.
        </Text>
        <View>
          {data.decks.map((deck) => {
            const here = assigned.has(deck.id);
            return (
              <Pressable
                key={deck.id}
                accessibilityRole="checkbox"
                accessibilityLabel={deck.name}
                accessibilityState={{ checked: here, disabled: busy }}
                disabled={busy}
                onPress={() => void run((repo) => repo.setDeckCategory(deck.id, here ? null : id))}
                style={({ pressed }) => [s.listRow, pressed && s.pressed]}
              >
                <DeckCover deck={deck} width={36} />
                <Text style={[s.label, { flex: 1 }]}>{deck.name}</Text>
                {here && <Icon name="check" size={18} color={colors.accent} />}
              </Pressable>
            );
          })}
        </View>
      </Sheet>
    </Screen>
  );
}
