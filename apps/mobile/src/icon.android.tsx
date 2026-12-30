import React from 'react';
import { Text, type StyleProp, type TextStyle } from 'react-native';
import { symbolFonts } from './app-fonts.android';
import type { Icon as IconComponent } from './icon';
import { glyphs } from './material-symbols';
import { symbols } from './symbols';
import { useColors } from './theme';

export { symbols, type IconName } from './symbols';

/** Decorative. The surrounding control carries the accessible name. */
export function Icon({
  name,
  size = 22,
  color,
  style,
}: React.ComponentProps<typeof IconComponent>) {
  const colors = useColors();
  return (
    <Text
      allowFontScaling={false}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={[
        {
          fontFamily: symbolFonts.filled,
          width: size,
          height: size,
          fontSize: size,
          lineHeight: size,
          includeFontPadding: false,
          flexShrink: 0,
          color: color ?? colors.ink,
        },
        style as StyleProp<TextStyle>,
      ]}
    >
      {glyphs[symbols[name].android]}
    </Text>
  );
}
