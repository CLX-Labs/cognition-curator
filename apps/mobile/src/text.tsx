import React, { useContext } from 'react';
import { StyleSheet, Text as NativeText, type TextProps } from 'react-native';
import { TypographyContext } from './brand';
import { useColors } from './theme';

/** System text. A style with an Archivo family gets that instead, once it has loaded. */
export function Text({ style, ...props }: TextProps) {
  const colors = useColors();
  const loaded = useContext(TypographyContext);
  const family = StyleSheet.flatten(style)?.fontFamily;
  return (
    <NativeText
      {...props}
      style={[
        { color: colors.ink },
        style,
        // Each Archivo family is a single weight; without it, keep the system font heavy.
        !!family &&
          (loaded ? { fontWeight: 'normal' } : { fontFamily: undefined, fontWeight: '800' }),
      ]}
    />
  );
}
