import { scheduledReviewEnabled } from '@recollect/contracts';
import { activeDeck, type LocalSnapshot } from './repository';

export type ForecastDay = { date: Date; count: number };
type Library = Pick<LocalSnapshot, 'decks' | 'cards' | 'reviewSettings'>;

function startOfDay(time: number, offset = 0) {
  const date = new Date(time);
  // Calendar arithmetic, so a clock change never shifts a card to another day.
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset);
}

/** When each scheduled deck's cards next come up. Paused decks are left out. */
function upcoming(data: Library, now: number) {
  const opens = new Map<string, number>();
  for (const deck of data.decks) {
    if (deck.deletedAt || !scheduledReviewEnabled(data.reviewSettings, deck.id)) continue;
    if (activeDeck(deck, now)) opens.set(deck.id, 0);
    // A timed pause ends on its own, and its cards return that day.
    else if (deck.silencedUntil) opens.set(deck.id, Date.parse(deck.silencedUntil));
  }
  return data.cards.flatMap((card) => {
    const open = opens.get(card.deckId);
    return card.deletedAt || open === undefined
      ? []
      : [{ deckId: card.deckId, at: Math.max(open, Date.parse(card.schedule.dueAt)) }];
  });
}

/**
 * Cards coming due on each local day, starting today. Overdue cards count today.
 * Each card appears once: its date after the next review is not known yet.
 */
export function dueForecast(data: Library, now = Date.now(), days = 7): ForecastDay[] {
  const starts = Array.from({ length: days + 1 }, (_, index) => startOfDay(now, index));
  const result = starts.slice(0, days).map((date) => ({ date, count: 0 }));
  for (const { at } of upcoming(data, now)) {
    if (at >= starts[days]!.getTime()) continue;
    const day = Math.max(0, starts.findIndex((start) => start.getTime() > at) - 1);
    result[day]!.count++;
  }
  return result;
}

/** The next time each deck has a card due, for decks that have one later than now. */
export function nextDueByDeck(data: Library, now = Date.now()) {
  const next = new Map<string, number>();
  for (const { deckId, at } of upcoming(data, now))
    if (at > now && at < (next.get(deckId) ?? Infinity)) next.set(deckId, at);
  return next;
}

export function dueDayLabel(at: number, now = Date.now()) {
  if (at < startOfDay(now, 1).getTime()) return 'Later today';
  if (at < startOfDay(now, 2).getTime()) return 'Tomorrow';
  const date = new Date(at);
  if (at < startOfDay(now, 7).getTime())
    return date.toLocaleDateString(undefined, { weekday: 'long' });
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

/** The same day inside a sentence: relative words lose their capital, names keep it. */
export function nextReviewText(at: number, now = Date.now()) {
  const label = dueDayLabel(at, now);
  return 'Next review: ' + (at < startOfDay(now, 2).getTime() ? label.toLowerCase() : label);
}

/** A rough session length at fifteen seconds a card. */
export function reviewMinutes(cards: number) {
  return Math.max(1, Math.round(cards / 4));
}
export function plural(count: number, noun: string) {
  return count + ' ' + noun + (count === 1 ? '' : 's');
}
