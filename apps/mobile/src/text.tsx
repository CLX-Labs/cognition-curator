import React, { useContext } from 'react';
import { StyleSheet, Text as NativeText, type TextProps } from 'react-native';
import { colors, fonts, TypographyContext } from './brand';

export function Text({ style, ...props }: TextProps) {
  const loaded = useContext(TypographyContext);
  const resolved = StyleSheet.flatten(style);
  const weight = Number(resolved?.fontWeight ?? 400);
  const family =
    resolved?.fontFamily ??
    (weight >= 800
      ? fonts.extraBold
      : weight >= 700
        ? fonts.bold
        : weight >= 500
          ? fonts.medium
          : fonts.regular);
  return (
    <NativeText
      {...props}
      style={[
        { color: colors.ink },
        style,
        {
          fontFamily: loaded ? family : undefined,
          // Each family is one static weight. Without it, keep the system font bold.
          fontWeight: loaded
            ? 'normal'
            : (resolved?.fontWeight ?? (resolved?.fontFamily ? '800' : undefined)),
        },
      ]}
    />
  );
}
