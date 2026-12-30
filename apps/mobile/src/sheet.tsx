import React from 'react';
import { ScrollView, StyleSheet, View, type ColorValue } from 'react-native';
import { BottomSheet, Group, Host, RNHostView } from '@expo/ui/swift-ui';
import {
  presentationBackground,
  presentationDetents,
  presentationDragIndicator,
  type PresentationDetent,
} from '@expo/ui/swift-ui/modifiers';
import { gutter } from './brand';
import { IconButton } from './controls';
import { Text } from './text';
import { systemColors as colors } from './theme';

/**
 * A system sheet over the current screen, with React Native content. Pages that
 * can be linked to are routes with a `formSheet` presentation instead.
 */
export function Sheet({
  open,
  title,
  onClose,
  detents = ['medium', 'large'],
  background = colors.background,
  color = colors.ink,
  scroll = true,
  footer,
  children,
}: {
  open: boolean;
  title: string;
  onClose(): void;
  detents?: PresentationDetent[];
  background?: ColorValue;
  /** Title and close button, for a sheet in a deck's colour. */
  color?: ColorValue;
  scroll?: boolean;
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Host style={styles.anchor} pointerEvents="none">
      <BottomSheet
        isPresented={open}
        onIsPresentedChange={(presented) => {
          if (!presented) onClose();
        }}
      >
        <Group
          modifiers={[
            presentationDetents(detents),
            presentationDragIndicator('visible'),
            presentationBackground(background),
          ]}
        >
          <RNHostView>
            <View style={{ flex: 1 }} onAccessibilityEscape={onClose}>
              <View style={styles.header}>
                <Text accessibilityRole="header" style={[styles.title, { color }]}>
                  {title}
                </Text>
                <IconButton icon="close" label="Close" size={36} color={color} onPress={onClose} />
              </View>
              {scroll ? (
                <ScrollView
                  style={{ flex: 1 }}
                  contentContainerStyle={styles.content}
                  keyboardShouldPersistTaps="handled"
                  automaticallyAdjustKeyboardInsets
                >
                  {children}
                </ScrollView>
              ) : (
                <View style={[styles.content, { flex: 1 }]}>{children}</View>
              )}
              {footer && <View style={styles.footer}>{footer}</View>}
            </View>
          </RNHostView>
        </Group>
      </BottomSheet>
    </Host>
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
    paddingTop: 20,
    paddingBottom: 8,
  },
  title: { flex: 1, fontSize: 20, lineHeight: 25, fontWeight: '700' },
  content: { paddingHorizontal: gutter, paddingTop: 6, paddingBottom: 24, gap: 18 },
  footer: { paddingHorizontal: gutter, paddingTop: 8, paddingBottom: 12, gap: 8 },
});
