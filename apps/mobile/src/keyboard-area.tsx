import React, { useEffect, useState } from 'react';
import { Keyboard, LayoutAnimation, Platform, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * Content of a fixed page, giving up the space the keyboard takes. The page ends
 * at the bottom inset: above the home indicator, or above the tab bar in a tab.
 */
export function KeyboardArea({ children }: { children(open: boolean): React.ReactNode }) {
  const window = useWindowDimensions();
  const { bottom } = useSafeAreaInsets();
  const [top, setTop] = useState<number | null>(null);
  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    const subscription = Keyboard.addListener('keyboardWillChangeFrame', (event) => {
      if (event.duration)
        LayoutAnimation.configureNext(
          LayoutAnimation.create(event.duration, 'keyboard', 'opacity'),
        );
      setTop(event.endCoordinates.screenY);
    });
    return () => subscription.remove();
  }, []);
  const covered = top === null ? 0 : Math.max(0, window.height - top - bottom);
  return <View style={{ flex: 1, marginBottom: covered }}>{children(covered > 0)}</View>;
}
