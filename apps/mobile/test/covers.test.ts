import { expect, it } from 'vitest';
import catalog from '../../../packages/db/catalog/recollect-ai-v1.json';
import { contrast, coverFor, palettes, type CoverPalette } from '../src/covers';
import { fitPoster } from '../src/poster-type';

const entries = Object.entries(palettes) as [string, CoverPalette][];
const deck = (patch: object) => ({
  id: 'deck-1',
  name: 'Misc',
  color: '#E7ED9B',
  icon: '📚',
  ...patch,
});

it.each(entries)('keeps text and drawings legible on the %s palette', (_name, palette) => {
  expect(contrast(palette.text, palette.ground)).toBeGreaterThanOrEqual(4.5);
  expect(contrast(palette.text, palette.deep)).toBeGreaterThanOrEqual(4.5);
  expect(contrast(palette.mark, palette.ground)).toBeGreaterThanOrEqual(2);
});

it('gives any stored colour a designed palette and keeps an exact choice', () => {
  const designed = entries.map(([, palette]) => palette.ground);
  for (const { color } of catalog.decks)
    expect(designed).toContain(coverFor(deck({ color })).palette.ground);
  for (const color of ['#000000', '#FFFFFF', '#808080', '#abcdef', 'not a colour', null])
    expect(designed).toContain(coverFor(deck({ color })).palette.ground);
  for (const ground of designed)
    expect(coverFor(deck({ color: ground.toLowerCase() })).palette.ground).toBe(ground);
});

it('is stable for a deck, and keeps its colour when it is renamed', () => {
  const first = coverFor(deck({}));
  expect(coverFor(deck({}))).toEqual(first);
  expect(coverFor(deck({ name: 'Renamed' })).palette).toBe(first.palette);
});

it('draws a chosen icon first, then the subject, then an unknown emoji as itself', () => {
  expect(coverFor(deck({ name: 'Coffee basics', icon: '🌍' })).motif).toBe('globe');
  expect(coverFor(deck({ name: 'Ordering coffee in Italy' })).motif).toBe('cup');
  expect(coverFor(deck({ name: 'Teaching methods' })).motif).not.toBe('cup');
  expect(coverFor(deck({ icon: '🐶' }))).toMatchObject({ motif: null, emoji: '🐶' });
  // Older data can hold a symbol or a name rather than an emoji.
  for (const icon of ['▤', 'book.fill', '', null])
    expect(coverFor(deck({ icon }))).toMatchObject({ motif: expect.any(String), emoji: null });
});

it('sizes poster type to its box and reports what must be truncated', () => {
  const box = { width: 216, height: 150 };
  const short = fitPoster('Italian for travel', box, { max: 62, min: 14 });
  const long = fitPoster('A very long deck title '.repeat(30), box, { max: 62, min: 14 });
  expect(short.used).toBeLessThanOrEqual(short.lines);
  expect(short.size).toBeGreaterThan(long.size);
  expect(long.size).toBe(14);
  expect(long.lines * long.lineHeight).toBeLessThanOrEqual(box.height);
});

it('never cuts a question it says fits, down to the last line', () => {
  const questions = [
    'Heart chamber that pumps to the body',
    ...catalog.decks.flatMap((entry) => entry.cards.map((card) => card.front)),
  ];
  // The space a question has beside its answer, on small and large phones.
  for (const box of [
    { width: 335, height: 128 },
    { width: 350, height: 161 },
    { width: 400, height: 190 },
  ])
    for (const question of questions) {
      const fit = fitPoster(question, box, { max: 72, min: 24 });
      expect(fit.lines, question).toBeGreaterThanOrEqual(fit.used);
      expect(fit.used * fit.lineHeight, question).toBeLessThanOrEqual(box.height);
    }
});
