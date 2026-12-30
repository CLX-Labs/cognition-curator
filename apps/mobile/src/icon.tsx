import React from 'react';
import type { ColorValue, StyleProp, ViewStyle } from 'react-native';
import { SymbolView, type SymbolViewProps, type SymbolWeight } from 'expo-symbols';
import { colors } from './brand';

type Names = Extract<SymbolViewProps['name'], { ios?: unknown }>;
const symbol = <Name extends Required<Pick<Names, 'ios' | 'android'>>>(name: Name) => name;

/** SF Symbols on iOS, Material Symbols on Android. */
export const symbols = {
  today: symbol({ ios: 'rectangle.stack.fill', android: 'stacks' }),
  library: symbol({ ios: 'books.vertical.fill', android: 'library_books' }),
  plus: symbol({ ios: 'plus', android: 'add' }),
  progress: symbol({ ios: 'chart.bar.fill', android: 'bar_chart' }),
  close: symbol({ ios: 'xmark', android: 'close' }),
  more: symbol({ ios: 'ellipsis', android: 'more_horiz' }),
  sliders: symbol({ ios: 'slider.horizontal.3', android: 'tune' }),
  check: symbol({ ios: 'checkmark', android: 'check' }),
  again: symbol({ ios: 'arrow.counterclockwise', android: 'replay' }),
  expand: symbol({ ios: 'text.magnifyingglass', android: 'zoom_in' }),
  hint: symbol({ ios: 'lightbulb.fill', android: 'lightbulb' }),
  pencil: symbol({ ios: 'pencil', android: 'edit' }),
  back: symbol({ ios: 'chevron.backward', android: 'arrow_back' }),
  forward: symbol({ ios: 'chevron.right', android: 'chevron_right' }),
  spark: symbol({ ios: 'sparkles', android: 'auto_awesome' }),
  people: symbol({ ios: 'person.2.fill', android: 'group' }),
  share: symbol({ ios: 'square.and.arrow.up', android: 'share' }),
  download: symbol({ ios: 'arrow.down.circle.fill', android: 'download' }),
  external: symbol({ ios: 'globe', android: 'public' }),
  sync: symbol({ ios: 'arrow.triangle.2.circlepath', android: 'sync' }),
  offline: symbol({ ios: 'icloud.slash', android: 'cloud_off' }),
  alert: symbol({ ios: 'exclamationmark.triangle.fill', android: 'warning' }),
  pause: symbol({ ios: 'pause.fill', android: 'pause' }),
  play: symbol({ ios: 'play.fill', android: 'play_arrow' }),
  image: symbol({ ios: 'photo', android: 'image' }),
  palette: symbol({ ios: 'paintpalette.fill', android: 'palette' }),
  trash: symbol({ ios: 'trash', android: 'delete' }),
  flame: symbol({ ios: 'flame.fill', android: 'local_fire_department' }),
  contrast: symbol({ ios: 'circle.lefthalf.filled', android: 'contrast' }),
  info: symbol({ ios: 'info.circle', android: 'info' }),
} as const;
export type IconName = keyof typeof symbols;

/** Decorative. The surrounding control carries the accessible name. */
export function Icon({
  name,
  size = 22,
  color = colors.ink,
  weight = 'semibold',
  style,
}: {
  name: IconName;
  size?: number;
  color?: ColorValue;
  weight?: SymbolWeight;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <SymbolView
      name={symbols[name]}
      size={size}
      tintColor={color}
      weight={weight}
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no"
      style={[{ width: size, height: size, flexShrink: 0 }, style]}
    />
  );
}
