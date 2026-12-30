import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

// The last known setting, so a screen's entrance can be decided on its first
// render. Until it is known, motion stays off.
let known = true;

export function useReducedMotion() {
  const [reduceMotion, setReduceMotion] = useState(known);
  useEffect(() => {
    let active = true;
    const update = (value: boolean) => {
      known = value;
      if (active) setReduceMotion(value);
    };
    void AccessibilityInfo.isReduceMotionEnabled()
      .then(update)
      .catch(() => undefined);
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', update);
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);
  return reduceMotion;
}
