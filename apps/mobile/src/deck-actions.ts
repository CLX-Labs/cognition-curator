import { Alert } from 'react-native';
import { router } from 'expo-router';
import type { Deck } from '@recollect/contracts';
import type { MenuGroup } from './header';
import { activeDeck, deckContent, dueCards } from './repository';
import { useStore } from './store';
import { reportError } from './ui';

/** What can be done with a deck, for its page's menu and for a long press on its cover. */
export function useDeckActions() {
  const { data, mutate } = useStore();
  const due = dueCards(data);
  function remove(deck: Deck, done?: () => void) {
    Alert.alert(
      'Delete ' + deck.name + '?',
      'The deck and its cards will be removed from your library and synchronized to your account. Any published marketplace snapshot stays published until you unpublish it in Library → Discover → Published. Other people’s downloaded copies stay in their libraries.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete deck',
          style: 'destructive',
          onPress: () => {
            void mutate((repo) => repo.remove('deck', deck.id, deck))
              .then(() => done?.())
              .catch(reportError);
          },
        },
      ],
    );
  }
  function togglePause(deck: Deck) {
    void mutate((repo) =>
      repo.saveDeck(
        { ...deckContent(deck), isSilenced: activeDeck(deck), silencedUntil: null },
        deck,
      ),
    ).catch(reportError);
  }
  const study = (deck: Deck, practice: boolean) =>
    router.push({ pathname: '/review', params: { deckId: deck.id, practice: String(practice) } });
  return {
    study,
    menu(deck: Deck, { onDeleted }: { onDeleted?(): void } = {}): MenuGroup[] {
      const cards = data.cards.some((card) => card.deckId === deck.id);
      const waiting = due.some((card) => card.deckId === deck.id);
      const params = { id: deck.id };
      return [
        {
          items: [
            ...(waiting
              ? [{ title: 'Review', icon: 'play' as const, onPress: () => study(deck, false) }]
              : []),
            ...(cards
              ? [
                  {
                    title: 'Practice all cards',
                    icon: 'today' as const,
                    onPress: () => study(deck, true),
                  },
                ]
              : []),
          ],
        },
        {
          items: [
            {
              title: 'Edit',
              icon: 'pencil',
              onPress: () => router.push({ pathname: '/decks/edit', params }),
            },
            {
              title: activeDeck(deck) ? 'Pause reviews' : 'Resume reviews',
              icon: activeDeck(deck) ? 'pause' : 'play',
              onPress: () => togglePause(deck),
            },
            {
              title: 'Insights',
              icon: 'progress',
              onPress: () => router.push({ pathname: '/insights', params: { deckId: deck.id } }),
            },
          ],
        },
        {
          items: [
            {
              title: 'Share with a friend',
              icon: 'share',
              onPress: () => router.push({ pathname: '/decks/share', params }),
            },
            {
              title: 'Marketplace',
              icon: 'external',
              onPress: () => router.push({ pathname: '/decks/publish', params }),
            },
          ],
        },
        {
          items: [
            {
              title: 'Delete deck',
              icon: 'trash',
              destructive: true,
              onPress: () => remove(deck, onDeleted),
            },
          ],
        },
      ];
    },
  };
}
