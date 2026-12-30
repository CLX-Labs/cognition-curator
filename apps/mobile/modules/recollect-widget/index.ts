import { requireOptionalNativeModule } from 'expo-modules-core';

/** The deck's cover as drawn in the app. Colours are #RRGGBB; `motif` names a bundled drawing. */
export interface WidgetCover {
  ground: string;
  deep: string;
  text: string;
  mark: string;
  detail: string;
  motif: string | null;
  emoji: string | null;
}

export interface WidgetCard {
  id: string;
  question: string;
  answer: string;
  deckName: string;
  /** Absent in snapshots saved before the Shelf; the widget then uses its own cover. */
  cover?: WidgetCover;
}

/** Cards coming due per local day. `start` is a YYYY-MM-DD date, so the widget can roll the days forward. */
export interface WidgetWeek {
  start: string;
  counts: number[];
}

export interface WidgetSnapshot {
  ownerId: string;
  dueCount: number;
  hasCards: boolean;
  updatedAt: string;
  topCard: WidgetCard | null;
  /** Cached previews let the native timeline rotate without opening the app. */
  reviewCards?: WidgetCard[];
  week?: WidgetWeek;
}

interface WidgetNativeModule {
  setWidgetOwner(ownerId: string | null): Promise<void>;
  publishWidget(json: string | null): Promise<void>;
}

const native = requireOptionalNativeModule<WidgetNativeModule>('RecollectWidget');
export const isWidgetAvailable = (): boolean => native !== null;

/** Call at auth restoration/login. Clears any snapshot belonging to a prior session. */
export async function setWidgetOwner(ownerId: string | null): Promise<void> {
  if (native) await native.setWidgetOwner(ownerId);
}

/** null also revokes active ownership, so a stale async publish after logout is rejected. */
export async function publishWidget(snapshot: WidgetSnapshot | null): Promise<void> {
  if (native) await native.publishWidget(snapshot === null ? null : JSON.stringify(snapshot));
}
