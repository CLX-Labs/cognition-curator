import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Card, Deck } from '@recollect/contracts';
import { initialSchedule } from '@recollect/scheduler';

const rig = vi.hoisted(() => ({
  params: { id: 'new', deckId: 'deck-id' } as { id: string; deckId?: string },
  deck: null as Deck | null,
  card: null as Card | null,
  extraCards: [] as Card[],
  nextId: 0,
  failRefresh: false,
  saveCard: vi.fn(async () => {}),
  remove: vi.fn(async () => {}),
  getState: vi.fn(async () => null),
  setState: vi.fn(async () => {}),
  dismissTo: vi.fn(),
  push: vi.fn(),
  alert: vi.fn(),
  reportError: vi.fn(),
}));
vi.mock('react-native', async () => {
  const host =
    (name: string) =>
    ({ children, ...props }: { children?: React.ReactNode }) =>
      React.createElement(name, props, children);
  return {
    ...(await import('./native-doubles')).appearance,
    Alert: { alert: (...args: unknown[]) => rig.alert(...args) },
    Image: () => null,
    View: host('view'),
    ScrollView: host('scroll'),
    Pressable: host('pressable'),
    // A box named like the field it stands for, wherever the page places it.
    TextInput: ({ accessibilityLabel, ...props }: { accessibilityLabel: string }) =>
      React.createElement('field', { label: accessibilityLabel, ...props }),
    StyleSheet: { create: <T>(styles: T) => styles },
  };
});
vi.mock('../src/keyboard-area', () => ({
  KeyboardArea: ({ children }: { children(open: boolean): React.ReactNode }) => children(false),
}));
vi.mock('../src/sheet', () => ({
  Sheet: ({ open, children }: { open: boolean; children: React.ReactNode }) =>
    open ? React.createElement('sheet', {}, children) : null,
}));
vi.mock('../src/context-menu', () => ({
  ContextMenu: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock('expo-router', () => ({
  useLocalSearchParams: () => rig.params,
  router: {
    dismissTo: (...args: unknown[]) => rig.dismissTo(...args),
    push: (...args: unknown[]) => rig.push(...args),
  },
}));
vi.mock('../src/store', () => ({
  useStore: () => {
    const repository = {
      newId: () => 'stable-' + ++rig.nextId,
      saveCard: (...args: unknown[]) => rig.saveCard(...args),
      remove: (...args: unknown[]) => rig.remove(...args),
      getState: (...args: unknown[]) => rig.getState(...args),
      setState: (...args: unknown[]) => rig.setState(...args),
    };
    return {
      data: {
        decks: rig.deck ? [rig.deck] : [],
        cards: [...(rig.card ? [rig.card] : []), ...rig.extraCards],
      },
      repository,
      mutate: async (work: (repo: typeof repository) => Promise<unknown>) => {
        await work(repository);
        if (rig.failRefresh) {
          rig.failRefresh = false;
          throw new Error('Refresh failed');
        }
      },
    };
  },
}));
vi.mock('../src/answer-generator', () => ({
  default: (props: Record<string, unknown>) => React.createElement('answer-generator', props),
}));
vi.mock('../src/deck-cover', () => ({
  CoverArt: () => null,
  DeckCover: () => null,
  useDeckPhoto: () => ({ photo: null, onError: () => {} }),
}));
vi.mock('../src/motion', () => {
  const plain = ({ children }: { children?: React.ReactNode }) => children;
  return { ArrivalGroup: plain, Rise: plain, Land: plain };
});
vi.mock('../src/icon', () => ({ Icon: () => null }));
vi.mock('../src/marketplace-catalog', () => ({ default: () => null }));
vi.mock('../src/shelf', () => ({
  CoverGrid: ({ items, render }: any) => items.map((item: object) => render(item, 150, 0)),
  ShelfDeck: ({ label, onPress }: { label: string; onPress(): void }) =>
    React.createElement('pressable', { accessibilityLabel: label, onPress }),
}));
vi.mock('../src/ui', async () => ({
  Screen: (await import('./native-doubles')).Screen,
  Text: ({ children, ...props }: { children: React.ReactNode }) =>
    React.createElement('text', props, children),
  Button: ({ label, ...props }: { label?: string; title: string }) =>
    React.createElement('button', { ...props, title: label ?? props.title }),
  Choices: () => null,
  Empty: ({ action, ...props }: { action?: React.ReactNode }) =>
    React.createElement('empty', props, action),
  Field: (props: Record<string, unknown>) => React.createElement('field', props),
  SyncNotice: () => null,
  colors: {},
  fonts: {},
  s: {},
  reportError: (...args: unknown[]) => rig.reportError(...args),
}));
import CardEditor from '../app/cards/[id]';
import DeckDetail from '../app/decks/[id]';
import Decks from '../app/(tabs)/decks';

let renderer: ReactTestRenderer | null = null;
const when = '2026-10-13T10:00:00.000Z';
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  rig.params = { id: 'new', deckId: 'deck-id' };
  rig.deck = {
    id: 'deck-id',
    ownerId: 'owner-id',
    name: 'Literature',
    description: '',
    color: '#DDE8D9',
    icon: '📚',
    isSilenced: false,
    silencedUntil: null,
    version: 1,
    createdAt: when,
    updatedAt: when,
    deletedAt: null,
  };
  rig.card = null;
  rig.extraCards = [];
  rig.nextId = 0;
  rig.failRefresh = false;
  rig.saveCard.mockResolvedValue(undefined);
  rig.remove.mockResolvedValue(undefined);
  rig.getState.mockResolvedValue(null);
});
afterEach(async () => {
  if (renderer) await act(async () => renderer!.unmount());
  renderer = null;
  vi.unstubAllGlobals();
});
const field = (label: string) =>
  renderer!.root.findAllByType('field').find((node) => node.props.label === label)!;
const button = (title: string) =>
  renderer!.root.findAllByType('button').find((node) => node.props.title === title)!;
async function mount() {
  await act(async () => {
    renderer = create(React.createElement(CardEditor));
  });
}
async function enter(front: string, back: string) {
  await act(async () => {
    field('Question').props.onChangeText(front);
    field('Answer').props.onChangeText(back);
  });
}
it('saves successive cards in the chosen deck, clears fields, and changes only the new answer scope', async () => {
  await mount();
  expect(
    renderer!.root.findAllByType('button').some((node) => node.props.title === 'Delete card'),
  ).toBe(false);
  expect(renderer!.root.findByType('screen').props.title).toBe('Literature');
  expect(renderer!.root.findByType('answer-generator').props.cardId).toBe('new');
  await enter(' First question ', ' First answer ');
  await act(async () => button('Save & add another').props.onPress());
  expect(rig.saveCard).toHaveBeenLastCalledWith(
    expect.objectContaining({
      id: 'stable-1',
      deckId: 'deck-id',
      front: 'First question',
      back: 'First answer',
    }),
    undefined,
  );
  expect(field('Question').props.value).toBe('');
  expect(field('Answer').props.value).toBe('');
  expect(renderer!.root.findByType('answer-generator').props.cardId).toBe('stable-2');
  expect(rig.dismissTo).not.toHaveBeenCalled();
  await enter('Second question', 'Second answer');
  await act(async () => button('Save card').props.onPress());
  expect(rig.saveCard).toHaveBeenLastCalledWith(
    expect.objectContaining({ id: 'stable-2', deckId: 'deck-id' }),
    undefined,
  );
  expect(rig.dismissTo).toHaveBeenCalledWith({
    pathname: '/decks/[id]',
    params: { id: 'deck-id' },
  });
});
it('reuses the assigned card ID when a save succeeds but refresh fails', async () => {
  await mount();
  await enter('Question', 'Answer');
  rig.failRefresh = true;
  await act(async () => button('Save & add another').props.onPress());
  expect(field('Question').props.value).toBe('Question');
  expect(rig.reportError).toHaveBeenCalledWith(
    expect.objectContaining({ message: 'Refresh failed' }),
  );
  await act(async () => button('Save & add another').props.onPress());
  expect(rig.saveCard.mock.calls.map((args) => (args[0] as { id: string }).id)).toEqual([
    'stable-1',
    'stable-1',
  ]);
  expect(renderer!.root.findByType('answer-generator').props.cardId).toBe('stable-2');
});
it('keeps optional details hidden and retains an edited card baseline through a concurrent refresh', async () => {
  rig.card = {
    id: 'card-id',
    deckId: 'deck-id',
    ownerId: 'owner-id',
    front: 'Original',
    back: 'Original answer',
    hint: 'Hint',
    explanation: 'Explanation',
    tags: ['tag'],
    aiGenerated: false,
    version: 4,
    createdAt: when,
    updatedAt: when,
    deletedAt: null,
    schedule: initialSchedule(when),
  };
  const baseline = rig.card;
  rig.params = { id: 'card-id' };
  await mount();
  expect(renderer!.root.findAllByType('field').map((node) => node.props.label)).toEqual([
    'Question',
    'Answer',
  ]);
  await enter('My edit', 'My answer');
  rig.card = { ...rig.card, front: 'Remote edit', version: 5 };
  await act(async () => renderer!.update(React.createElement(CardEditor)));
  await act(async () => button('Save changes').props.onPress());
  expect(rig.saveCard).toHaveBeenCalledWith(
    expect.objectContaining({ id: 'card-id', front: 'My edit', hint: 'Hint', tags: ['tag'] }),
    baseline,
  );
});
it('explains a pending answer save lock and enables saving again after Set aside', async () => {
  await mount();
  await enter('Question', 'My own answer');
  await act(async () => renderer!.root.findByType('answer-generator').props.onPendingChange(true));
  expect(button('Save & add another').props.disabled).toBe(true);
  const copy = renderer!.root
    .findAllByType('text')
    .map((node) => node.props.children)
    .join(' ');
  expect(copy).toContain('Set aside');
  await act(async () => renderer!.root.findByType('answer-generator').props.onPendingChange(false));
  expect(button('Save & add another').props.disabled).toBe(false);
});
it('asks before discarding unsaved card entry, and holds the sheet open until then', async () => {
  await mount();
  await enter('Unsaved question', 'Unsaved answer');
  expect(renderer!.root.findByType('screen').props.gesture).toBe(false);
  await act(async () => button('Close').props.onPress());
  expect(rig.dismissTo).not.toHaveBeenCalled();
  expect(rig.alert).toHaveBeenCalledWith(
    'Discard unsaved edits?',
    expect.any(String),
    expect.any(Array),
  );
  const actions = rig.alert.mock.calls[0]![2] as { text: string; onPress?: () => void }[];
  await act(async () => actions.find((action) => action.text === 'Discard edits')!.onPress!());
  expect(rig.dismissTo).toHaveBeenCalledWith({
    pathname: '/decks/[id]',
    params: { id: 'deck-id' },
  });
});

it('offers deletion without opening optional details and removes only after confirmation', async () => {
  populateDeck(1);
  rig.card = rig.extraCards[0]!;
  rig.extraCards = [];
  rig.params = { id: rig.card.id };
  const baseline = rig.card;
  await mount();
  expect(renderer!.root.findAllByType('field').map((node) => node.props.label)).toEqual([
    'Question',
    'Answer',
  ]);
  await act(async () => button('Delete card').props.onPress());
  expect(rig.alert).toHaveBeenLastCalledWith(
    'Delete this card?',
    expect.any(String),
    expect.any(Array),
  );
  const firstActions = rig.alert.mock.calls.at(-1)![2] as {
    text: string;
    style?: string;
    onPress?: () => void;
  }[];
  expect(firstActions.find((action) => action.text === 'Cancel')!.style).toBe('cancel');
  await act(async () => firstActions.find((action) => action.text === 'Cancel')!.onPress?.());
  expect(rig.remove).not.toHaveBeenCalled();
  expect(rig.dismissTo).not.toHaveBeenCalled();

  rig.card = { ...rig.card, front: 'Remote edit', version: 2 };
  await act(async () => renderer!.update(React.createElement(CardEditor)));
  await act(async () => button('Delete card').props.onPress());
  const actions = rig.alert.mock.calls.at(-1)![2] as { text: string; onPress?: () => void }[];
  await act(async () => actions.find((action) => action.text === 'Delete')!.onPress!());
  expect(rig.remove).toHaveBeenCalledExactlyOnceWith('card', baseline.id, baseline);
  expect(rig.dismissTo).toHaveBeenCalledWith({
    pathname: '/decks/[id]',
    params: { id: 'deck-id' },
  });
});

it('keeps the editor open and reports a failed delete', async () => {
  populateDeck(1);
  rig.card = rig.extraCards[0]!;
  rig.extraCards = [];
  rig.params = { id: rig.card.id };
  const error = new Error('Delete failed');
  rig.remove.mockRejectedValueOnce(error);
  await mount();
  await act(async () => button('Delete card').props.onPress());
  const actions = rig.alert.mock.calls.at(-1)![2] as { text: string; onPress?: () => void }[];
  await act(async () => actions.find((action) => action.text === 'Delete')!.onPress!());
  expect(rig.reportError).toHaveBeenCalledWith(error);
  expect(rig.dismissTo).not.toHaveBeenCalled();
  expect(button('Delete card')).toBeDefined();
});

function populateDeck(count: number) {
  rig.extraCards = Array.from({ length: count }, (_, index) => ({
    id: 'card-' + index,
    deckId: 'deck-id',
    ownerId: 'owner-id',
    front: 'Question ' + index,
    back: 'Answer ' + index,
    hint: '',
    explanation: '',
    tags: index === count - 1 ? ['last-card'] : [],
    aiGenerated: false,
    version: 1,
    createdAt: when,
    updatedAt: when,
    deletedAt: null,
    schedule: initialSchedule(when),
  }));
}
const pressable = (label: string) =>
  renderer!.root
    .findAllByType('pressable')
    .find((node) => node.props.accessibilityLabel === label)!;
const renderedCards = () =>
  renderer!.root
    .findAllByType('pressable')
    .filter((node) => String(node.props.accessibilityLabel).startsWith('Edit card:'));
it('offers both due review and all-card practice for the same deck with due cards', async () => {
  rig.params = { id: 'deck-id' };
  populateDeck(3);
  rig.extraCards = rig.extraCards.map((card) => ({
    ...card,
    schedule: { ...card.schedule, dueAt: '2020-01-01T00:00:00.000Z' },
  }));
  await act(async () => {
    renderer = create(React.createElement(DeckDetail));
  });
  expect(button('Review 3 due')).toBeDefined();
  expect(button('Practice all cards')).toBeDefined();
  await act(async () => button('Review 3 due').props.onPress());
  expect(rig.push).toHaveBeenLastCalledWith({
    pathname: '/review',
    params: { deckId: 'deck-id', practice: 'false' },
  });
  await act(async () => button('Practice all cards').props.onPress());
  expect(rig.push).toHaveBeenLastCalledWith({
    pathname: '/review',
    params: { deckId: 'deck-id', practice: 'true' },
  });
});
it('bounds a large deck’s rows while searching all cards and offers its options in one menu', async () => {
  rig.params = { id: 'deck-id' };
  populateDeck(95);
  await act(async () => {
    renderer = create(React.createElement(DeckDetail));
  });
  expect(renderedCards()).toHaveLength(40);
  await act(async () => button('Show more of 95 cards').props.onPress());
  expect(renderedCards()).toHaveLength(80);
  const search = renderer!.root.findByType('search');
  await act(async () => search.props.onChange('last-card'));
  expect(renderedCards()).toHaveLength(1);
  expect(renderedCards()[0]!.props.accessibilityLabel).toContain('Edit card: Question 94');
  await act(async () => search.props.onChange(''));
  expect(renderedCards().length).toBeGreaterThan(1);
  expect(button('Delete deck').props.destructive).toBe(true);
  await act(async () => button('Delete deck').props.onPress());
  expect(rig.remove).not.toHaveBeenCalled();
  const actions = rig.alert.mock.calls.at(-1)![2] as { text: string; onPress?: () => void }[];
  await act(async () => actions.find((action) => action.text === 'Delete deck')!.onPress!());
  expect(rig.remove).toHaveBeenCalledExactlyOnceWith('deck', 'deck-id', rig.deck);
  expect(rig.dismissTo).toHaveBeenLastCalledWith('/decks');
});
it('hands generation an explicit deck destination and offers writing a card beside it', async () => {
  rig.params = { id: 'deck-id' };
  await act(async () => {
    renderer = create(React.createElement(DeckDetail));
  });
  await act(async () => button('Suggest cards').props.onPress());
  expect(rig.dismissTo).toHaveBeenCalledWith({
    pathname: '/generate',
    params: { deckId: 'deck-id', fromDeck: 'true' },
  });
  await act(async () => button('Write a card').props.onPress());
  expect(rig.push).toHaveBeenCalledWith({
    pathname: '/cards/[id]',
    params: { id: 'new', deckId: 'deck-id' },
  });
});
it('opens the cover editor by tapping the deck header artwork', async () => {
  rig.params = { id: 'deck-id' };
  await act(async () => {
    renderer = create(React.createElement(DeckDetail));
  });
  await act(async () => pressable('Change cover').props.onPress());
  expect(rig.push).toHaveBeenCalledWith({ pathname: '/decks/edit', params: { id: 'deck-id' } });
});
it('opens a deck from the entire row and matches its description in library search', async () => {
  rig.deck = { ...rig.deck!, description: 'Fiction and authors' };
  await act(async () => {
    renderer = create(React.createElement(Decks));
  });
  const rows = () =>
    renderer!.root
      .findAllByType('pressable')
      .filter((node) => String(node.props.accessibilityLabel).startsWith('Open Literature'));
  const row = rows()[0]!;
  await act(async () => row.props.onPress());
  expect(rig.push).toHaveBeenCalledWith({
    pathname: '/decks/[id]',
    params: { id: 'deck-id' },
  });
  await act(async () => renderer!.root.findByType('search').props.onChange('authors'));
  expect(rows()).toHaveLength(1);
  await act(async () => renderer!.root.findByType('search').props.onChange('  missing  '));
  expect(rows()).toHaveLength(0);
  expect(renderer!.root.findByType('empty').props.title).toBe('No decks found');
});
