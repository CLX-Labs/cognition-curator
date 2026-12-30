import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { colors, gutter, radius } from './brand';
import { Rise } from './motion';
import { IconButton, Text, s } from './ui';
import { useReducedMotion } from './use-reduced-motion';

/** A bottom sheet for short choices. Renders nothing while closed. */
export function Sheet({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose(): void;
  children: React.ReactNode;
}) {
  const reduceMotion = useReducedMotion();
  if (!open) return null;
  return (
    <Modal
      visible
      transparent
      animationType={reduceMotion ? 'none' : 'fade'}
      onRequestClose={onClose}
    >
      <SafeAreaProvider>
        <View style={styles.backdrop}>
          <Pressable
            accessible={false}
            importantForAccessibility="no"
            style={StyleSheet.absoluteFill}
            onPress={onClose}
          />
          <Rise distance={64} fade={false} style={styles.frame}>
            <SafeAreaView
              edges={['bottom', 'left', 'right']}
              style={styles.sheet}
              accessibilityViewIsModal
              onAccessibilityEscape={onClose}
            >
              <View style={[s.between, styles.header]}>
                <Text accessibilityRole="header" style={[s.sectionTitle, { flex: 1 }]}>
                  {title}
                </Text>
                <IconButton icon="close" label="Close" onPress={onClose} />
              </View>
              <ScrollView
                style={{ flexGrow: 0 }}
                contentContainerStyle={styles.content}
                keyboardShouldPersistTaps="handled"
              >
                {children}
              </ScrollView>
            </SafeAreaView>
          </Rise>
        </View>
      </SafeAreaProvider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#11111180' },
  frame: { width: '100%', maxWidth: 640, maxHeight: '82%', alignSelf: 'center' },
  sheet: {
    flexShrink: 1,
    backgroundColor: colors.background,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
  },
  header: { paddingLeft: gutter, paddingRight: 8, paddingTop: 10 },
  content: { paddingHorizontal: gutter, paddingTop: 6, paddingBottom: 20, gap: 16 },
});
