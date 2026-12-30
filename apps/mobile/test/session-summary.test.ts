import { expect, it } from 'vitest';
import type { Card, Deck } from '@recollect/contracts';
import { summarizeSession } from '../src/session-summary';

const now = new Date(2026, 9, 14, 15, 0).getTime();
const deck = (id: string) => ({ id, name: id, deletedAt: null }) as Deck;
const card = (id: string, deckId: string, days: number) =>
  ({
    id,
    deckId,
    deletedAt: null,
    schedule: { dueAt: new Date(2026, 9, 14 + days, 15).toISOString() },
  }) as Card;
const result = (cardId: string, deckId: string, remembered = true) => ({
  cardId,
  deckId,
  remembered,
});

it('groups decks in the order they were met and counts only this session', () => {
  const data = {
    decks: [deck('a'), deck('b')],
    cards: [card('1', 'a', 7), card('2', 'b', 1), card('3', 'b', 1), card('other', 'a', 1)],
  };
  const summary = summarizeSession(
    [result('2', 'b', false), result('1', 'a'), result('3', 'b')],
    data,
    now,
  );
  expect(summary.decks.map((item) => [item.deck.id, item.count])).toEqual([
    ['b', 2],
    ['a', 1],
  ]);
  expect(summary).toMatchObject({ remembered: 2, unsure: 1 });
  expect(summary.returns.map((day) => day.count)).toEqual([2, 1]);
  expect(summary.returns[0]!.label).toBe('Tomorrow');
  expect(summary.returns.map((day) => day.decks.map(({ id }) => id))).toEqual([['b'], ['a']]);
});

it('folds distant days together and leaves out decks or dates it cannot show', () => {
  const cards = [1, 2, 3, 4, 5].map((days) => card(String(days), 'gone', days));
  const summary = summarizeSession(
    [...cards.map((item) => result(item.id, 'gone')), result('past', 'gone')],
    { decks: [], cards: [...cards, card('past', 'gone', -1)] },
    now,
  );
  expect(summary.decks).toEqual([]);
  expect(summary.returns.map((day) => day.count)).toEqual([1, 1, 1, 2]);
  expect(summary.returns.at(-1)!.label).toBe('Later');
});
