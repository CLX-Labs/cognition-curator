import { AndroidHaptics, performAndroidHapticsAsync } from 'expo-haptics';
import type { createReviewHaptics as create } from './review-haptics';

/**
 * Android names its feedback by meaning and tunes it to each phone's motor, so an
 * answer uses those effects: one for confirmed, its own double pulse for rejected.
 */
export const createReviewHaptics: typeof create = () => {
  let active = true;
  const play = (effect: AndroidHaptics) => {
    // Device feedback must never interrupt a review or reveal.
    if (active) void performAndroidHapticsAsync(effect).catch(() => undefined);
  };
  return {
    answer: (remembered) => play(remembered ? AndroidHaptics.Confirm : AndroidHaptics.Reject),
    reveal: () => play(AndroidHaptics.Context_Click),
    cancel: () => undefined,
    setActive: (value) => {
      active = value;
    },
  };
};
