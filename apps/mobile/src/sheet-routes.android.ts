import type { NativeStackNavigationOptions } from 'expo-router/native-stack';

/** Every stack. Pages draw their own app bar, so it is there from the first frame. */
export const stackOptions = {
  headerShown: false,
} satisfies NativeStackNavigationOptions;

/** A full-screen dialog: rises over the page it belongs to, and closes with a cross. */
const page = {
  presentation: 'card',
  animation: 'slide_from_bottom',
} satisfies NativeStackNavigationOptions;

/** Pages that start and finish one thing. */
export const sheetRoutes: Record<string, NativeStackNavigationOptions> = {
  'cards/[id]': page,
  'decks/new': page,
  'decks/edit': page,
  'decks/share': page,
  'decks/publish': page,
  'categories/settings': page,
  'profile/edit': page,
  report: page,
};
