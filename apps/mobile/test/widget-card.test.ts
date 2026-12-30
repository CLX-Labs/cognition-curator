import { expect, it, vi } from 'vitest';
import type { Card, Deck } from '@recollect/contracts';
import { initialSchedule } from '@recollect/scheduler';
import {
  selectWidgetCard,
  widgetCardPreview,
  widgetReviewPool,
  widgetWeek,
  WIDGET_REVIEW_CARD_LIMIT,
} from '../src/widget-card';

const timestamp = '2026-10-25T12:00:00.000Z';
const deck: Deck = {
  id: 'deck',
  ownerId: 'owner',
  name: 'Italian',
  description: '',
  color: '#123456',
  icon: '📚',
  isSilenced: true,
  silencedUntil: null,
  version: 1,
  createdAt: timestamp,
  updatedAt: timestamp,
  deletedAt: null,
};
const card = (id: string): Card => ({
  id,
  ownerId: deck.ownerId,
  deckId: deck.id,
  front: id,
  back: 'Answer',
  hint: '',
  explanation: '',
  tags: [],
  aiGenerated: false,
  version: 1,
  createdAt: timestamp,
  updatedAt: timestamp,
  deletedAt: null,
  schedule: initialSchedule('2026-11-25T12:00:00.000Z'),
});
const first = card('first'),
  second = card('second');
const library = { decks: [deck], cards: [first, second] };

it('chooses a random saved card even when nothing is due and its deck is paused', () => {
  expect(selectWidgetCard(library, [], null, () => 0)).toBe(first);
  expect(selectWidgetCard(library, [], null, () => 0.99)).toBe(second);
});

it('retains the same fallback through refreshes while reflecting edits to its content', () => {
  const random = vi.fn(() => 0);
  const edited = { ...second, front: 'Edited question' };
  expect(selectWidgetCard({ ...library, cards: [first, edited] }, [], second.id, random)).toBe(
    edited,
  );
  expect(random).not.toHaveBeenCalled();
});

it('replaces a removed fallback, skips deleted or orphaned cards, and prioritizes due cards', () => {
  expect(selectWidgetCard(library, [first], second.id, () => 0.99)).toBe(first);
  expect(selectWidgetCard({ decks: [deck], cards: [first] }, [], second.id, () => 0)).toBe(first);
  const invalid = [
    { ...first, deletedAt: timestamp },
    { ...second, deckId: 'removed-deck' },
  ];
  expect(selectWidgetCard({ decks: [deck], cards: invalid }, [], second.id)).toBeUndefined();
  expect(selectWidgetCard({ decks: [], cards: [first] }, [])).toBeUndefined();
  expect(selectWidgetCard({ decks: [deck], cards: [] }, [])).toBeUndefined();
});

it('bounds multilingual card previews before the native widget payload limit without broken surrogates', () => {
  const preview = widgetCardPreview(
    { ...first, front: '😀'.repeat(20_000), back: '漢'.repeat(30_000) },
    { ...deck, name: '🌱'.repeat(200) },
  );
  expect(preview.question).toBe('😀'.repeat(500));
  expect(preview.answer).toBe('漢'.repeat(500));
  expect(preview.deckName).toBe('🌱'.repeat(100));
  expect(preview.id).toBe(first.id);
  expect(Buffer.byteLength(JSON.stringify(preview))).toBeLessThan(131_072);
});

it('carries the cover the app draws for the deck, whether a drawing or an emoji', () => {
  const blue = { ...deck, color: '#1D47C9' };
  expect(widgetCardPreview(first, blue).cover).toEqual({
    ground: '#1D47C9',
    deep: '#122E8C',
    text: '#FFFFFF',
    mark: '#A9C1FF',
    detail: '#6E92F5',
    motif: 'arches',
    emoji: null,
  });
  expect(widgetCardPreview(first, { ...blue, icon: '🦊' }).cover).toMatchObject({
    motif: null,
    emoji: '🦊',
  });
});

it('caches distinct live cards for daily rotation, including saved cards when their deck is paused', () => {
  const removedDeck = { ...deck, id: 'removed-deck', deletedAt: timestamp };
  const pool = widgetReviewPool({
    decks: [deck, removedDeck],
    cards: [second, first, first, { ...card('deleted'), deletedAt: timestamp },
      { ...card('orphan'), deckId: 'missing' }, { ...card('removed'), deckId: removedDeck.id }],
  }, []);
  expect(pool.map((preview) => preview.id)).toEqual([first.id, second.id]);
  expect(pool[0]).toMatchObject({ question: first.front, deckName: deck.name });
  expect(widgetReviewPool({ decks: [], cards: [first] }, [])).toEqual([]);
});

it('keeps the rotation order stable across database ordering changes and reflects content edits', () => {
  const before = widgetReviewPool(library, []);
  expect(widgetReviewPool({ ...library, cards: [second, first] }, [])).toEqual(before);
  const edited = { ...second, front: 'Updated question' };
  expect(widgetReviewPool({ ...library, cards: [edited, first] }, [edited])).toEqual([
    { ...before[1], question: edited.front }, before[0],
  ]);
});

it('reserves bounded cache space for due cards before filling it with the saved-card fallback', () => {
  const cards = Array.from({ length: 30 }, (_, index) => card(String(index).padStart(2, '0')));
  const due = [cards[29]!, cards[28]!];
  const pool = widgetReviewPool({ decks: [deck], cards }, due);
  expect(pool).toHaveLength(WIDGET_REVIEW_CARD_LIMIT);
  expect(pool.slice(0, 2).map((preview) => preview.id)).toEqual(['28', '29']);
  expect(pool.some((preview) => preview.id === '00')).toBe(true);
  expect(widgetReviewPool({ decks: [deck], cards: [first] }, [card('outside-library')]))
    .toEqual([widgetCardPreview(first, deck)]);
});

it('fits the entire rotation and legacy fallback under the native byte limit with worst-case escaped text', () => {
  const cards = Array.from({ length: 30 }, (_, index) => ({
    ...card(`00000000-0000-4000-8000-${String(index).padStart(12, '0')}`),
    front: '\u0000'.repeat(20_000),
    back: '\u0000'.repeat(20_000),
  }));
  const reviewCards = widgetReviewPool({
    decks: [{ ...deck, name: '\u0000'.repeat(200) }], cards,
  }, cards);
  const payload = {
    ownerId: '00000000-0000-4000-8000-000000000000',
    dueCount: cards.length,
    hasCards: true,
    updatedAt: timestamp,
    topCard: reviewCards[0],
    reviewCards,
    week: widgetWeek({ decks: [deck], cards, reviewSettings: null }),
  };
  expect(reviewCards).toHaveLength(WIDGET_REVIEW_CARD_LIMIT);
  expect(Buffer.byteLength(JSON.stringify(payload))).toBeLessThan(131_072);
});

it('dates the forecast by the local day it starts on', () => {
  const now = new Date(2026, 9, 5, 23, 30);
  const due = { ...first, schedule: { ...first.schedule, dueAt: new Date(2026, 9, 6, 0, 30).toISOString() } };
  expect(
    widgetWeek({ decks: [{ ...deck, isSilenced: false }], cards: [due], reviewSettings: null }, +now),
  ).toEqual({ start: '2026-10-05', counts: [0, 1, 0, 0, 0, 0, 0] });
});
