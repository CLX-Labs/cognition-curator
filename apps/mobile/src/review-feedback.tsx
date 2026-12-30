import React, { useEffect, useRef } from 'react';
import { Animated, Platform, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { Icon } from './icon';
import { Text } from './ui';
import { useReducedMotion } from './use-reduced-motion';
import { useColors } from './theme';

export type ReviewFeedback = { id: number; remembered: boolean };

export function ReviewFeedbackCue({
  feedback,
  style,
}: {
  feedback: ReviewFeedback | null;
  style?: StyleProp<ViewStyle>;
}) {
  const colors = useColors();
  const reduceMotion = useReducedMotion();
  const opacity = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    opacity.setValue(1);
    if (!feedback || reduceMotion) return;
    const animation = Animated.timing(opacity, {
      toValue: 0,
      delay: 360,
      duration: 140,
      useNativeDriver: Platform.OS !== 'web',
    });
    animation.start();
    return () => animation.stop();
  }, [feedback, reduceMotion, opacity]);

  if (!feedback) return null;
  const color = feedback.remembered ? colors.onInk : colors.ink;
  return (
    <Animated.View
      testID="review-feedback"
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.badge,
        { backgroundColor: feedback.remembered ? colors.ink : colors.surfaceStrong, opacity },
        style,
      ]}
    >
      <Icon name={feedback.remembered ? 'check' : 'again'} size={16} color={color} />
      <Text style={[styles.label, { color }]}>
        {feedback.remembered ? 'Remembered' : 'Review later'}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  badge: {
    position: 'absolute',
    top: -52,
    right: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 9,
  },
  label: { fontSize: 15, lineHeight: 20, fontWeight: '700' },
});
