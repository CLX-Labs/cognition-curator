import React from 'react';
import type { ColorValue } from 'react-native';
import { renderToImageAsync } from 'expo-font';
import { NativeTabs } from 'expo-router/unstable-native-tabs';
import { symbolFonts } from './app-fonts.android';
import { fade } from './compose.android';
import { glyphs } from './material-symbols';
import { symbols } from './symbols';
import { useColors } from './theme';

const family = (fontFamily: string) => ({
  getImageSource: async (name: keyof typeof glyphs, size: number, color: ColorValue) =>
    renderToImageAsync(glyphs[name], { fontFamily, size, color: String(color), lineHeight: size }),
});
const outlined = family(symbolFonts.outlined);
const filled = family(symbolFonts.filled);
/** Outlined at rest, filled when selected, from the fonts that are already loaded. */
const icon = (name: 'today' | 'library' | 'plus' | 'progress') => ({
  default: <NativeTabs.Trigger.VectorIcon family={outlined} name={symbols[name].android} />,
  selected: <NativeTabs.Trigger.VectorIcon family={filled} name={symbols[name].android} />,
});
const icons = {
  today: icon('today'),
  library: icon('library'),
  plus: icon('plus'),
  progress: icon('progress'),
};

/** The Material navigation bar. Today carries what is due, and back returns to it. */
export function TabBar({ due }: { due: number }) {
  const colors = useColors();
  return (
    <NativeTabs
      backgroundColor={colors.background}
      indicatorColor={fade(colors.accent, 0.16)}
      rippleColor={fade(colors.accent, 0.12)}
      iconColor={{ default: colors.muted, selected: colors.accent }}
      labelStyle={{
        default: { color: colors.muted, fontSize: 12, fontWeight: '500' },
        selected: { color: colors.ink, fontSize: 12, fontWeight: '700' },
      }}
      labelVisibilityMode="labeled"
      badgeBackgroundColor={colors.accentFill}
      badgeTextColor={colors.onFill}
      backBehavior="initialRoute"
    >
      <NativeTabs.Trigger name="(today)">
        <NativeTabs.Trigger.Icon src={icons.today} />
        <NativeTabs.Trigger.Label>Today</NativeTabs.Trigger.Label>
        {!!due && <NativeTabs.Trigger.Badge>{String(due)}</NativeTabs.Trigger.Badge>}
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="decks">
        <NativeTabs.Trigger.Icon src={icons.library} />
        <NativeTabs.Trigger.Label>Library</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="generate">
        <NativeTabs.Trigger.Icon src={icons.plus} />
        <NativeTabs.Trigger.Label>Create</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="progress">
        <NativeTabs.Trigger.Icon src={icons.progress} />
        <NativeTabs.Trigger.Label>Progress</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
