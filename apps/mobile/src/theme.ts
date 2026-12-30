import { DynamicColorIOS, PlatformColor, StyleSheet, type ColorValue } from 'react-native';
import { tokens } from './brand';

export type Colors = Record<keyof typeof tokens, ColorValue>;

/**
 * On iOS each colour carries both values and the system picks one where it is
 * drawn, so nothing has to render again. Only iOS files may read this directly.
 */
export const systemColors = {
  ...Object.fromEntries(
    Object.entries(tokens).map(([name, [light, dark]]) => [
      name,
      light === dark ? light : DynamicColorIOS({ light, dark }),
    ]),
  ),
  background: PlatformColor('systemBackground'),
} as Colors;

/** The interface colours of the current appearance. */
export function useColors(): Colors {
  return systemColors;
}

/** A style sheet that uses interface colours. Returns the hook that reads it. */
export function createStyles<Styles extends StyleSheet.NamedStyles<Styles>>(
  build: (colors: Colors) => Styles & StyleSheet.NamedStyles<Styles>,
): () => Styles {
  const styles = StyleSheet.create(build(systemColors));
  return () => styles;
}
