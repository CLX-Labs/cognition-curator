import React from 'react';
import { Modal, ScrollView, StatusBar, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import type { Card } from '@recollect/contracts';
import { gutter, radius } from './brand';
import type { CoverPalette } from './covers';
import { descenderRoom, posterLeading } from './poster-type';
import { Button, IconButton, Text, colors, fonts, s } from './ui';
import { useReducedMotion } from './use-reduced-motion';

export type ReviewReadingSection = 'card' | 'hint' | 'context';

export function ReviewReadingSheet({
  card,
  palette,
  revealed,
  section,
  onClose,
  onManage,
}: {
  card: Card;
  palette: CoverPalette;
  revealed: boolean;
  section: ReviewReadingSection;
  onClose(): void;
  onManage(): void;
}) {
  const reduceMotion = useReducedMotion();
  const label = section === 'hint' ? 'Hint' : section === 'context' ? 'Context' : 'Answer';
  const showQuestion = section !== 'card' || revealed;
  const content =
    section === 'hint' ? card.hint : section === 'context' ? card.explanation : card.back;
  const long = card.front.length > 160;
  const question = {
    fontFamily: long ? fonts.bold : fonts.poster,
    fontSize: long ? 22 : 40,
    lineHeight: long ? 31 : Math.ceil(40 * posterLeading(card.front)),
    color: palette.text,
    ...(long ? {} : descenderRoom(40)),
  };
  return (
    <Modal
      testID="review-reader"
      visible
      presentationStyle="fullScreen"
      animationType={reduceMotion ? 'none' : 'fade'}
      onRequestClose={onClose}
    >
      <SafeAreaProvider>
        <StatusBar barStyle={palette.text === colors.onInk ? 'light-content' : 'dark-content'} />
        <SafeAreaView
          style={{ flex: 1, backgroundColor: palette.ground }}
          edges={['top', 'left', 'right']}
        >
          <View style={{ flex: 1 }} accessibilityViewIsModal onAccessibilityEscape={onClose}>
            <View style={styles.header}>
              <Text style={[s.label, { flex: 1, color: palette.text }]}>
                {showQuestion ? label : card.aiGenerated ? 'Concept' : 'Question'}
              </Text>
              <IconButton
                icon="close"
                label="Back to review"
                color={palette.text}
                onPress={onClose}
              />
            </View>
            <ScrollView
              style={{ flex: 1 }}
              contentContainerStyle={{ flexGrow: 1 }}
              contentInsetAdjustmentBehavior="never"
              showsVerticalScrollIndicator
            >
              <View style={styles.page}>
                <Text
                  testID={showQuestion ? 'review-reader-question' : 'review-reader-text'}
                  accessibilityRole="header"
                  selectable
                  style={question}
                >
                  {card.front}
                </Text>
              </View>
              {showQuestion && (
                <View style={styles.sheet}>
                  <View style={[styles.page, { paddingTop: 0 }]}>
                    <Text testID="review-reader-text" selectable style={styles.body}>
                      {content}
                    </Text>
                  </View>
                </View>
              )}
            </ScrollView>
            <SafeAreaView
              edges={['bottom']}
              style={{ backgroundColor: showQuestion ? colors.background : palette.ground }}
            >
              <View style={styles.footer}>
                <Button
                  title="Edit or delete card"
                  icon="pencil"
                  size="compact"
                  variant={showQuestion ? 'secondary' : 'inverse'}
                  onPress={onManage}
                />
                <Text
                  style={[
                    s.caption,
                    { textAlign: 'center' },
                    !showQuestion && { color: palette.text },
                  ]}
                >
                  This leaves the review. Cards you rated are saved.
                </Text>
              </View>
            </SafeAreaView>
          </View>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    paddingLeft: gutter,
    paddingRight: 8,
  },
  page: {
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
    paddingHorizontal: gutter,
    paddingTop: 10,
    paddingBottom: 26,
  },
  sheet: {
    flexGrow: 1,
    paddingTop: 28,
    backgroundColor: colors.background,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
  },
  body: { fontSize: 20, lineHeight: 31, fontWeight: '500' },
  footer: {
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
    paddingHorizontal: gutter,
    paddingVertical: 12,
    gap: 8,
  },
});
