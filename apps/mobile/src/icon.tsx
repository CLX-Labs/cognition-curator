import React from 'react';
import type { ColorValue, StyleProp, ViewStyle } from 'react-native';
import { SymbolView, type SymbolWeight } from 'expo-symbols';
import { symbols, type IconName } from './symbols';
import { systemColors as colors } from './theme';

export { symbols, type IconName } from './symbols';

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
