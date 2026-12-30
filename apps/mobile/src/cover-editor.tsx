import React from 'react';
import { View } from 'react-native';
import { artChoices, coverFor, palettes, type CoverPalette, type CoverSource } from './covers';
import { CoverArt } from './deck-cover';
import { Icon } from './icon';
import { PopWhen, PressScale } from './motion';
import { Text } from './ui';
import { useColors } from './theme';

/** Color and drawing for a deck without a photo. */
export function CoverEditor({
  deck,
  disabled = false,
  onColor,
  onIcon,
}: {
  deck: CoverSource;
  disabled?: boolean;
  onColor(color: string): void;
  onIcon(icon: string): void;
}) {
  const colors = useColors();
  const current = coverFor(deck);
  return (
    <View style={{ gap: 18, paddingVertical: 8 }}>
      <View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {(Object.values(palettes) as CoverPalette[]).map((palette) => {
            const selected = palette.ground === current.palette.ground;
            return (
              <PressScale
                to={0.9}
                key={palette.ground}
                accessibilityRole="button"
                accessibilityState={{ selected, disabled }}
                accessibilityLabel={palette.label}
                disabled={disabled}
                onPress={() => onColor(palette.ground)}
                style={[
                  {
                    width: 44,
                    height: 44,
                    borderRadius: 22,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: palette.ground,
                  },
                ]}
              >
                <PopWhen when={selected}>
                  <Icon name="check" size={26} color={palette.text} />
                </PopWhen>
              </PressScale>
            );
          })}
        </View>
      </View>
      <View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {artChoices.map((choice) => {
            const selected = choice.icon === deck.icon;
            return (
              <PressScale
                to={0.9}
                key={choice.icon}
                accessibilityRole="button"
                accessibilityState={{ selected, disabled }}
                accessibilityLabel={choice.label}
                disabled={disabled}
                onPress={() => onIcon(choice.icon)}
                style={[
                  {
                    width: 74,
                    height: 56,
                    borderRadius: 12,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: current.palette.ground,
                    borderWidth: 4,
                    borderColor: selected ? colors.ink : current.palette.ground,
                  },
                ]}
              >
                {choice.motif ? (
                  <CoverArt
                    cover={{ palette: current.palette, motif: choice.motif, emoji: null }}
                    width={56}
                  />
                ) : (
                  <Text
                    maxFontSizeMultiplier={1.2}
                    style={{
                      fontSize: 15,
                      lineHeight: 20,
                      fontWeight: '700',
                      color: current.palette.text,
                    }}
                  >
                    Auto
                  </Text>
                )}
              </PressScale>
            );
          })}
        </View>
      </View>
    </View>
  );
}
