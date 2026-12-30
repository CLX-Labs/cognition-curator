import type { Card } from '@recollect/contracts';
import { coverFor, type CoverSource } from './covers';
import { dueForecast } from './forecast';
import type { LocalSnapshot } from './repository';
import type { WidgetCard, WidgetWeek } from '../modules/recollect-widget';

// Fourteen previews plus the legacy topCard fit the native 128 KiB snapshot cap,
// even when all clipped text needs six-byte JSON escaping.
export const WIDGET_REVIEW_CARD_LIMIT = 14;

/** Prefer a due card; otherwise retain a random library card until it is removed. */
export function selectWidgetCard(
  snapshot: Pick<LocalSnapshot, 'decks' | 'cards'>,
  due: readonly Card[],
  previousFallbackId?: string | null,
  random = Math.random,
): Card | undefined {
  if (due[0]) return due[0];
  const decks = new Set(snapshot.decks.filter((deck) => !deck.deletedAt).map((deck) => deck.id));
  const cards = snapshot.cards.filter((card) => !card.deletedAt && decks.has(card.deckId));
  const previous = cards.find((card) => card.id === previousFallbackId);
  if (previous || !cards.length) return previous;
  return cards[Math.floor(random() * cards.length)];
}

/** Bound text before crossing the native bridge's encoded snapshot size limit. */
export function widgetCardPreview(
  card: Card,
  deck: CoverSource,
): WidgetCard {
  const clip = (value: string, length: number) => Array.from(value).slice(0, length).join('');
  const { palette, motif, emoji } = coverFor(deck);
  return {
    id: card.id,
    question: clip(card.front, 500),
    answer: clip(card.back, 500),
    deckName: clip(deck.name, 100),
    cover: {
      ground: palette.ground,
      deep: palette.deep,
      text: palette.text,
      mark: palette.mark,
      detail: palette.detail,
      motif,
      emoji: emoji && clip(emoji, 16),
    },
  };
}

/**
 * Due cards get first access to the cache; saved cards fill the remaining space
 * so daily rotation still offers variety when only one card (or none) is due.
 * The native widget rotates this pool, so its question need not be due today.
 */
export function widgetReviewPool(
  snapshot: Pick<LocalSnapshot, 'decks' | 'cards'>,
  due: readonly Card[],
): WidgetCard[] {
  const decks = new Map(snapshot.decks.filter((deck) => !deck.deletedAt).map((deck) => [deck.id, deck]));
  const dueIds = new Set(due.map((card) => card.id));
  const cards = snapshot.cards
    .filter((card) => !card.deletedAt && decks.has(card.deckId))
    .sort((a, b) => Number(dueIds.has(b.id)) - Number(dueIds.has(a.id)) ||
      (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const seen = new Set<string>();
  const pool: WidgetCard[] = [];
  for (const card of cards) {
    if (seen.has(card.id)) continue;
    seen.add(card.id);
    pool.push(widgetCardPreview(card, decks.get(card.deckId)!));
    if (pool.length === WIDGET_REVIEW_CARD_LIMIT) break;
  }
  return pool;
}

/** The same seven days Today shows, dated so that an unopened app's widget can move on to tomorrow. */
export function widgetWeek(data: Parameters<typeof dueForecast>[0], now = Date.now()): WidgetWeek {
  const days = dueForecast(data, now);
  const { date } = days[0]!;
  const pad = (value: number) => String(value).padStart(2, '0');
  return {
    start: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
    counts: days.map((day) => day.count),
  };
}
