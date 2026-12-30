import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import type { Deck } from '@recollect/contracts';
import { gutter } from './brand';
import { DeckCover, type CoverDeck } from './deck-cover';
import { PressScale } from './motion';
import { Text } from './text';

/** Covers in a row that runs off the edge of the page. */
export function Shelf({
  children,
  gap = 13,
  snap,
}: {
  children: React.ReactNode;
  gap?: number;
  snap?: number;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      decelerationRate={snap ? 'fast' : undefined}
      snapToInterval={snap}
      style={{ marginHorizontal: -gutter }}
      contentContainerStyle={{ paddingHorizontal: gutter, gap }}
    >
      {children}
    </ScrollView>
  );
}

/** Covers wrapped onto as many lines as they need. */
export function CoverGrid({ children }: { children: React.ReactNode }) {
  return <View style={styles.grid}>{children}</View>;
}

export type DeckStatus = { strong?: string; text: string };

/** A deck standing on the shelf: its cover, then what is waiting in it. */
export function ShelfDeck({
  deck,
  width,
  height,
  status,
  note,
  label,
  onPress,
}: {
  deck: CoverDeck | Deck;
  width: number;
  height?: number;
  /** One line on large covers, two on small ones. */
  status: DeckStatus;
  note?: string;
  label: string;
  onPress(): void;
}) {
  const large = width > 180;
  return (
    <PressScale
      to={0.96}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={{ width, gap: large ? 10 : 7 }}
    >
      <DeckCover deck={deck} width={width} height={height} />
      <Text style={large ? styles.large : styles.small}>
        {!!status.strong && (
          <Text style={[styles.small, large && styles.large, styles.strong]}>{status.strong}</Text>
        )}
        {!!status.strong && (large ? ' ' : '\n')}
        {status.text}
        {!!note && '\n' + note}
      </Text>
    </PressScale>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 13, rowGap: 20 },
  small: { fontSize: 14.5, lineHeight: 19 },
  large: { fontSize: 16, lineHeight: 21 },
  strong: { fontWeight: '700' },
});
