import React, { useEffect, useRef, useState } from 'react';
import { Keyboard, LayoutAnimation, View } from 'react-native';
import type { KeyboardArea as KeyboardAreaComponent } from './keyboard-area';

/**
 * Content of a fixed page, giving up the space the keyboard takes. The window is
 * edge to edge and does not resize, so what is covered is measured from the page's
 * own bottom, which may be the navigation bar of a tab.
 */
export function KeyboardArea({ children }: React.ComponentProps<typeof KeyboardAreaComponent>) {
  const frame = useRef<View>(null);
  const [covered, setCovered] = useState(0);
  useEffect(() => {
    const settle = (height: number) => {
      LayoutAnimation.configureNext(LayoutAnimation.create(180, 'easeInEaseOut', 'opacity'));
      setCovered(height);
    };
    const shown = Keyboard.addListener('keyboardDidShow', ({ endCoordinates }) =>
      frame.current?.measureInWindow((_x, y, _width, height) =>
        settle(Math.max(0, y + height - endCoordinates.screenY)),
      ),
    );
    const hidden = Keyboard.addListener('keyboardDidHide', () => settle(0));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);
  return (
    <View ref={frame} collapsable={false} style={{ flex: 1 }}>
      <View style={{ flex: 1, marginBottom: covered }}>{children(covered > 0)}</View>
    </View>
  );
}
