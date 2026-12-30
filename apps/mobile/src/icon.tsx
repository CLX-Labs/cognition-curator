import React from 'react';
import { Image } from 'react-native';
import { iconArt } from './art';
import { colors } from './brand';

export type IconName = keyof typeof iconArt;

/** Decorative. The surrounding control carries the accessible name. */
export function Icon({
  name,
  size = 22,
  color = colors.ink,
}: {
  name: IconName;
  size?: number;
  color?: string;
}) {
  return (
    <Image
      source={iconArt[name]}
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no"
      style={{ width: size, height: size, tintColor: color, flexShrink: 0 }}
    />
  );
}
