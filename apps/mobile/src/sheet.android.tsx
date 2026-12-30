import React, { useEffect, useRef, useState } from 'react';
import { Keyboard, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { ModalBottomSheet, RNHostView, type ModalBottomSheetRef } from '@expo/ui/jetpack-compose';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { gutter } from './brand';
import { ComposeHost, fade } from './compose.android';
import { IconButton } from './controls';
import type { Sheet as SheetComponent } from './sheet';
import { Text } from './text';
import { useColors } from './theme';

/** Of the window: tall enough to work in, with the page still showing above. */
const TALLEST = 0.86;

/** The drag handle above the content. */
const HANDLE = 48;

function useKeyboardHeight() {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', ({ endCoordinates }) =>
      setHeight(endCoordinates.height),
    );
    const hidden = Keyboard.addListener('keyboardDidHide', () => setHeight(0));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);
  return height;
}

/** A Material bottom sheet with React Native content, as tall as what it holds. */
export function Sheet({
  open,
  title,
  onClose,
  detents = ['medium', 'large'],
  background,
  color,
  scroll = true,
  footer,
  children,
}: React.ComponentProps<typeof SheetComponent>) {
  const colors = useColors();
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardHeight();
  const sheet = useRef<ModalBottomSheetRef>(null);
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) setMounted(true);
  // What it held stays in it while it slides away.
  const held = useRef({ title, footer, children });
  if (open) held.current = { title, footer, children };
  useEffect(() => {
    if (open || !mounted) return;
    let active = true;
    const gone = () => {
      if (active) setMounted(false);
    };
    void (sheet.current?.hide() ?? Promise.resolve()).then(gone, gone);
    return () => {
      active = false;
    };
  }, [open, mounted]);
  if (!mounted) return null;
  const tallest = Math.round(
    keyboard ? window.height - keyboard - insets.top - HANDLE : window.height * TALLEST,
  );
  const full = !scroll || !detents.includes('medium');
  const ink = color ?? colors.ink;
  const ground = background ?? colors.sheet;
  return (
    <ComposeHost style={styles.anchor} pointerEvents="none">
      <ModalBottomSheet
        ref={sheet}
        skipPartiallyExpanded
        onDismissRequest={onClose}
        containerColor={ground}
        contentColor={ink}
        scrimColor={fade('#000000', 0.45)}
      >
        <RNHostView matchContents={{ vertical: true }}>
          <View
            style={[
              { width: Math.min(window.width, 640) },
              full ? { height: tallest } : { maxHeight: tallest },
            ]}
          >
            <View style={styles.header}>
              <Text accessibilityRole="header" style={[styles.title, { color: ink }]}>
                {held.current.title}
              </Text>
              <IconButton icon="close" label="Close" size={40} color={ink} onPress={onClose} />
            </View>
            {scroll ? (
              <ScrollView
                nestedScrollEnabled
                style={full ? { flex: 1 } : { flexGrow: 0, flexShrink: 1 }}
                contentContainerStyle={styles.content}
                keyboardShouldPersistTaps="handled"
              >
                {held.current.children}
              </ScrollView>
            ) : (
              <View style={[styles.content, { flex: 1 }]}>{held.current.children}</View>
            )}
            {held.current.footer && <View style={styles.footer}>{held.current.footer}</View>}
          </View>
        </RNHostView>
      </ModalBottomSheet>
    </ComposeHost>
  );
}

const styles = StyleSheet.create({
  anchor: { position: 'absolute', width: 1, height: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingLeft: gutter,
    paddingRight: 14,
    paddingBottom: 8,
  },
  title: { flex: 1, fontSize: 22, lineHeight: 28, fontWeight: '600' },
  content: { paddingHorizontal: gutter, paddingTop: 6, paddingBottom: 24, gap: 18 },
  footer: { paddingHorizontal: gutter, paddingTop: 8, paddingBottom: 12, gap: 8 },
});
