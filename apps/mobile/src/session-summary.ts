import type { Deck } from '@recollect/contracts';
import { dueDayLabel } from './forecast';
import type { LocalSnapshot } from './repository';

export type SessionResult = { cardId: string; deckId: string; remembered: boolean };
export type SessionSummary = {
  decks: { deck: Deck; count: number }[];
  remembered: number;
  unsure: number;
  /** When this session's cards come back, soonest first. */
  returns: { label: string; count: number }[];
};

const RETURN_LINES = 3;

/** What a finished session adds up to, read from the schedules it just saved. */
export function summarizeSession(
  results: readonly SessionResult[],
  data: Pick<LocalSnapshot, 'decks' | 'cards'>,
  now = Date.now(),
): SessionSummary {
  const counts = new Map<string, number>();
  for (const { deckId } of results) counts.set(deckId, (counts.get(deckId) ?? 0) + 1);
  const reviewed = new Set(results.map((result) => result.cardId));
  const returns = new Map<string, number>();
  for (const at of data.cards
    .filter((card) => reviewed.has(card.id) && !card.deletedAt)
    .map((card) => Date.parse(card.schedule.dueAt))
    .filter((at) => at > now)
    .sort((a, b) => a - b)) {
    const label = dueDayLabel(at, now);
    returns.set(label, (returns.get(label) ?? 0) + 1);
  }
  const days = [...returns].map(([label, count]) => ({ label, count }));
  const remembered = results.filter((result) => result.remembered).length;
  return {
    decks: [...counts].flatMap(([id, count]) => {
      const deck = data.decks.find((item) => item.id === id && !item.deletedAt);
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
              count: days.slice(RETURN_LINES - 1).reduce((total, day) => total + day.count, 0),
            },
          ],
  };
}
