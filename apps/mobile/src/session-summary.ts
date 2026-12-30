import type { Deck } from '@recollect/contracts';
import { dueDayLabel } from './forecast';
import type { LocalSnapshot } from './repository';

export type SessionResult = { cardId: string; deckId: string; remembered: boolean };
/** `decks` are the ones coming back that day, soonest card first. */
export type ReturnDay = { label: string; count: number; decks: Deck[] };
export type SessionSummary = {
  decks: { deck: Deck; count: number }[];
  remembered: number;
  unsure: number;
  /** When this session's cards come back, soonest first. */
  returns: ReturnDay[];
};

const RETURN_LINES = 4;

/** What a finished session adds up to, read from the schedules it just saved. */
export function summarizeSession(
  results: readonly SessionResult[],
  data: Pick<LocalSnapshot, 'decks' | 'cards'>,
  now = Date.now(),
): SessionSummary {
  const counts = new Map<string, number>();
  for (const { deckId } of results) counts.set(deckId, (counts.get(deckId) ?? 0) + 1);
  const reviewed = new Set(results.map((result) => result.cardId));
  const returns = new Map<string, { count: number; decks: Set<string> }>();
  for (const { at, deckId } of data.cards
    .filter((card) => reviewed.has(card.id) && !card.deletedAt)
    .map((card) => ({ at: Date.parse(card.schedule.dueAt), deckId: card.deckId }))
    .filter(({ at }) => at > now)
    .sort((a, b) => a.at - b.at)) {
    const label = dueDayLabel(at, now);
    const day = returns.get(label) ?? { count: 0, decks: new Set<string>() };
    day.count++;
    day.decks.add(deckId);
    returns.set(label, day);
  }
  const deckOf = (id: string) => data.decks.find((deck) => deck.id === id && !deck.deletedAt);
  const days = [...returns].map(([label, { count, decks }]) => ({
    label,
    count,
    decks: [...decks].flatMap((id) => deckOf(id) ?? []),
  }));
  const later = days.slice(RETURN_LINES - 1);
  const remembered = results.filter((result) => result.remembered).length;
  return {
    decks: [...counts].flatMap(([id, count]) => {
      const deck = deckOf(id);
      return deck ? [{ deck, count }] : [];
    }),
    remembered,
    unsure: results.length - remembered,
    returns:
      days.length <= RETURN_LINES
        ? days
        : [
            ...days.slice(0, RETURN_LINES - 1),
            {
              label: 'Later',
              count: later.reduce((total, day) => total + day.count, 0),
              decks: [...new Set(later.flatMap((day) => day.decks))],
            },
          ],
  };
}
