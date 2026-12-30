import { expect, it } from 'vitest';
import { defaultReviewSettingsInput, type Card, type Deck } from '@recollect/contracts';
import { initialSchedule } from '@recollect/scheduler';
import { dueForecast, nextDueByDeck } from '../src/forecast';

const now = new Date(2026, 9, 14, 15, 0).getTime();
const at = (days: number, hours = 15) => new Date(2026, 9, 14 + days, hours).toISOString();
const record = {
  ownerId: '00000000-0000-4000-8000-000000000001',
  version: 1,
  createdAt: at(-30),
  updatedAt: at(-30),
  deletedAt: null,
};
const deck = (id: string, patch: Partial<Deck> = {}): Deck => ({
  id,
  name: id,
  description: '',
  color: '#CF3319',
  icon: '📚',
  isSilenced: false,
  silencedUntil: null,
  ...record,
  ...patch,
});
let sequence = 0;
const card = (deckId: string, dueAt: string, patch: Partial<Card> = {}): Card => ({
  id: 'card-' + ++sequence,
  deckId,
  front: 'Q',
  back: 'A',
  hint: '',
  explanation: '',
  tags: [],
  aiGenerated: false,
  schedule: { ...initialSchedule(record.createdAt), dueAt },
  ...record,
  ...patch,
});
const counts = (data: Parameters<typeof dueForecast>[0]) =>
  dueForecast(data, now).map((day) => day.count);

it('counts overdue cards today and each later card on its local day', () => {
  const cards = [
    card('a', at(-9)),
    card('a', at(0, 23)),
    card('a', at(1, 0)),
    card('a', at(6, 23)),
    card('a', at(7, 0)),
    card('a', at(2), { deletedAt: at(-1) }),
  ];
  expect(counts({ decks: [deck('a')], cards })).toEqual([2, 1, 0, 0, 0, 0, 1]);
});

it('leaves out paused decks and categories, and resumes a timed pause on its date', () => {
  const decks = [
    deck('off', { isSilenced: true }),
    deck('timed', { isSilenced: true, silencedUntil: at(3) }),
    deck('gone', { deletedAt: at(-1) }),
    deck('muted'),
  ];
  const cards = decks.map(({ id }) => card(id, at(-1)));
  const reviewSettings = {
    ...defaultReviewSettingsInput('00000000-0000-4000-8000-000000000001'),
    ...record,
    categories: [
      { id: 'category', name: 'Muted', color: '#DDD9E8', reviewEnabled: false, cadence: null },
    ],
    deckCategories: { muted: 'category' },
  };
  expect(counts({ decks, cards, reviewSettings })).toEqual([0, 0, 0, 1, 0, 0, 0]);
  expect([...nextDueByDeck({ decks, cards, reviewSettings }, now)]).toEqual([
    ['timed', Date.parse(at(3))],
  ]);
});
