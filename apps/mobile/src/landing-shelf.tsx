import React, { useState } from 'react';
import { View } from 'react-native';
import { colors } from './brand';
import { DeckCover, type CoverDeck } from './deck-cover';
import { FillBar, Land, motion } from './motion';
import { Text } from './text';

const POSTERS = 5;
const GAP = 12;

/** How long a shelf takes to fill, for counts that tick alongside it. */
export const landingTime = (decks: number) => 260 + Math.min(decks, POSTERS) * motion.landing;

/** Decks returning to the shelf. The app's one closing gesture, at any size. */
export default function LandingShelf({
  decks,
  color = colors.ink,
  play = true,
  largest = 156,
}: {
  decks: { deck: CoverDeck; caption?: string }[];
  /** The shelf and its captions. */
  color?: string;
  play?: boolean;
  largest?: number;
}) {
  const [room, setRoom] = useState(350);
  const shown = decks.slice(0, POSTERS);
  const width = Math.min(
    largest,
    Math.floor((room - GAP * (shown.length + 1)) / Math.max(1, shown.length)),
  );
  return (
    <View onLayout={({ nativeEvent }) => setRoom(nativeEvent.layout.width)}>
      <View style={{ flexDirection: 'row', gap: GAP, paddingHorizontal: GAP }}>
        {shown.map(({ deck }, index) => (
          <Land key={deck.id} index={index} delay={90} play={play}>
            <DeckCover deck={deck} width={width} />
          </Land>
        ))}
      </View>
      <FillBar
        amount={1}
        from={play ? 0 : 1}
        color={color}
        style={{ height: 6, borderRadius: 3 }}
      />
      {shown.some((item) => item.caption) && (
        <View style={{ flexDirection: 'row', gap: GAP, paddingHorizontal: GAP, paddingTop: 10 }}>
          {shown.map(({ deck, caption }) => (
            <Text
              key={deck.id}
              accessibilityLabel={deck.name + ', ' + caption}
              maxFontSizeMultiplier={1.4}
              style={{ width, fontSize: 14.5, lineHeight: 19, fontWeight: '700', color }}
            >
              {caption}
            </Text>
          ))}
        </View>
      )}
      {decks.length > POSTERS && (
        <Text
          style={{ paddingHorizontal: GAP, paddingTop: 4, fontSize: 14.5, lineHeight: 19, color }}
        >
          and {decks.length - POSTERS} more
        </Text>
      )}
    </View>
  );
}
