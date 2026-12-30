import type { NativeStackNavigationOptions } from 'expo-router/native-stack';

const page = { presentation: 'modal' } satisfies NativeStackNavigationOptions;
const half = {
  presentation: 'formSheet',
  sheetAllowedDetents: [0.6, 1],
  sheetGrabberVisible: true,
} satisfies NativeStackNavigationOptions;

/** Every stack. Its pages describe their own bar with `Header`. */
export const stackOptions = {
  headerBackButtonDisplayMode: 'minimal',
} satisfies NativeStackNavigationOptions;

/** Pages that start and finish one thing: system sheets over the page they belong to. */
export const sheetRoutes: Record<string, NativeStackNavigationOptions> = {
  'cards/[id]': page,
  'decks/new': page,
  'decks/edit': page,
  'decks/share': half,
  'decks/publish': page,
  'categories/settings': page,
  'profile/edit': half,
  report: page,
};
