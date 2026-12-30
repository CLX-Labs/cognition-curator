import React, { useCallback, useId, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { isLiquidGlassAvailable } from 'expo-glass-effect';
import * as Haptics from 'expo-haptics';
import {
  Button,
  GlassEffectContainer,
  HStack,
  Host,
  Image,
  Namespace,
  Text,
} from '@expo/ui/swift-ui';
import {
  accessibilityAddTraits,
  accessibilityHint,
  accessibilityLabel,
  accessibilityValue,
  animation,
  Animation,
  background,
  buttonStyle,
  contentShape,
  contentTransition,
  font,
  foregroundStyle,
  frame,
  glassEffect,
  glassEffectId,
  lineLimit,
  minimumScaleFactor,
  padding,
  shapes,
} from '@expo/ui/swift-ui/modifiers';
import { systemColors as colors } from './theme';
import { useReducedMotion } from './use-reduced-motion';

const glass = isLiquidGlassAvailable();
const HEIGHT = 44;
/** Between open drops. The glass joins below `REACH`, so drops part as they settle. */
const GAP = 7;
const REACH = 6;

export type PourOption<Value> = {
  value: Value;
  /** On an open drop. */
  title: string;
  /** On the closed pill, which has room for words. */
  long: string;
  /** Spoken name. */
  label: string;
};

/**
 * One choice from a short set, resting as a glass pill that names the current one.
 * A tap pours it into a drop per choice; choosing gathers them again. Fills the
 * width its row leaves, so opening moves nothing around it.
 */
export function PourChoices<Value extends string | number | null>({
  options,
  selected,
  onSelect,
  label,
  align = 'leading',
}: {
  options: readonly PourOption<Value>[];
  selected: Value;
  onSelect(value: Value): void;
  label: string;
  /** The edge the pill rests on. */
  align?: 'leading' | 'trailing';
}) {
  const [open, setOpen] = useState(false);
  const reduceMotion = useReducedMotion();
  const namespace = useId();
  const close = useCallback(() => setOpen(false), []);
  useFocusEffect(useCallback(() => close, [close]));

  const press = (value: Value) => {
    void Haptics.selectionAsync().catch(() => undefined);
    setOpen(!open);
    if (open && value !== selected) onSelect(value);
  };
  return (
    <View style={styles.row} onAccessibilityEscape={close}>
      {open && (
        // A tap anywhere else puts it away.
        <Pressable accessible={false} style={styles.elsewhere} onPressIn={close} />
      )}
      <Host ignoreSafeArea="all" style={styles.host}>
        <Namespace id={namespace}>
          <GlassEffectContainer
            spacing={REACH}
            modifiers={
              reduceMotion
                ? []
                : [animation(Animation.spring({ duration: 0.45, bounce: 0.22 }), open)]
            }
          >
            <HStack
              spacing={GAP}
              modifiers={[frame({ maxWidth: Infinity, height: HEIGHT, alignment: align })]}
            >
              {options
                .filter((option) => open || option.value === selected)
                .map((option) => {
                  const current = option.value === selected;
                  const filled = open && current;
                  return (
                    <Button
                      // The current drop is the pill itself, so the others pour out of it.
                      key={String(option.value)}
                      onPress={() => press(option.value)}
                      modifiers={[
                        buttonStyle('plain'),
                        accessibilityLabel(open ? option.label : label),
                        accessibilityValue(open ? '' : option.label),
                        accessibilityHint(open ? '' : 'Shows the choices'),
                        ...(filled ? [accessibilityAddTraits(['isSelected'])] : []),
                      ]}
                    >
                      <HStack
                        spacing={5}
                        modifiers={[
                          foregroundStyle(filled ? colors.onFill : colors.ink),
                          ...(open
                            ? [frame({ minWidth: 36, maxWidth: 46, height: HEIGHT })]
                            : [padding({ horizontal: 15 }), frame({ height: HEIGHT })]),
                          contentShape(shapes.capsule()),
                          ...(glass
                            ? [
                                glassEffect({
                                  glass: {
                                    variant: 'regular',
                                    interactive: true,
                                    tint: filled ? colors.accentFill : undefined,
                                  },
                                  shape: 'capsule',
                                }),
                                glassEffectId(String(option.value), namespace),
                              ]
                            : [
                                background(
                                  filled ? colors.accentFill : colors.surface,
                                  shapes.capsule(),
                                ),
                              ]),
                        ]}
                      >
                        <Text
                          modifiers={[
                            font({ textStyle: 'subheadline', weight: 'semibold' }),
                            lineLimit(1),
                            minimumScaleFactor(0.6),
                            contentTransition('interpolate'),
                          ]}
                        >
                          {open ? option.title : option.long}
                        </Text>
                        {open ? null : (
                          <Image systemName="chevron.down" size={11} color={colors.muted} />
                        )}
                      </HStack>
                    </Button>
                  );
                })}
            </HStack>
          </GlassEffectContainer>
        </Namespace>
      </Host>
    </View>
  );
}

const styles = StyleSheet.create({
  // Above the content after it, for the catch-all behind the open drops.
  row: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: HEIGHT, zIndex: 1 },
  host: { height: HEIGHT, alignSelf: 'stretch' },
  elsewhere: { position: 'absolute', top: -1000, bottom: -2000, left: -1000, right: -1000 },
});
