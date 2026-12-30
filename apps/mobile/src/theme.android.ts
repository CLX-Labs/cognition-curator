import { StyleSheet, useColorScheme } from 'react-native';
import { tokens } from './brand';
import type { Colors } from './theme';

/**
 * Android views keep the colour they were given, so a component that draws one has
 * to render again when the appearance changes. Reading colours through a hook does
 * that and keeps everything else in place: a review, a draft, the scroll position.
 */
const pick = (index: 0 | 1) =>
  Object.fromEntries(Object.entries(tokens).map(([name, pair]) => [name, pair[index]])) as Colors;
const schemes = { light: pick(0), dark: pick(1) };

const useScheme = () => (useColorScheme() === 'dark' ? 'dark' : 'light');

export function useColors(): Colors {
  return schemes[useScheme()];
}

export function createStyles<Styles extends StyleSheet.NamedStyles<Styles>>(
  build: (colors: Colors) => Styles & StyleSheet.NamedStyles<Styles>,
): () => Styles {
  const styles = {
    light: StyleSheet.create(build(schemes.light)),
    dark: StyleSheet.create(build(schemes.dark)),
  };
  return () => styles[useScheme()];
}
