import React from 'react';
import type { Card } from '@recollect/contracts';
import type { CoverPalette } from './covers';
import { descenderRoom, posterLeading } from './poster-type';
import { Sheet } from './sheet';
import { Button, Text, fonts } from './ui';
import { useColors } from './theme';

export type ReviewReadingSection = 'card' | 'hint' | 'context';

/** The whole text of a card, in a sheet of the deck's colour over the review. */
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
  section: ReviewReadingSection | null;
  onClose(): void;
  onManage(): void;
}) {
  const colors = useColors();
  const showQuestion = section !== 'card' || revealed;
  const label =
    section === 'hint'
      ? 'Hint'
      : section === 'context'
        ? 'Context'
        : showQuestion
          ? 'Answer'
          : card.aiGenerated
            ? 'Concept'
            : 'Question';
  const content =
    section === 'hint' ? card.hint : section === 'context' ? card.explanation : card.back;
  const long = card.front.length > 160;
  return (
    <Sheet
      open={section !== null}
      title={label}
      onClose={onClose}
      background={palette.ground}
      color={palette.text}
      footer={
        <Button
          title="Edit or delete card"
          label="Edit or delete card. This leaves the review. Cards you rated are saved."
          icon="pencil"
          variant="ghost"
          size="compact"
          color={palette.text}
          onPress={onManage}
        />
      }
    >
      <Text
        testID={showQuestion ? 'review-reader-question' : 'review-reader-text'}
        accessibilityRole="header"
        selectable
        style={[
          long
            ? { fontSize: 22, lineHeight: 30, fontWeight: '700' }
            : {
                fontFamily: fonts.poster,
                fontSize: 36,
                lineHeight: Math.ceil(36 * posterLeading(card.front)),
                ...descenderRoom(36),
              },
          { color: palette.text },
        ]}
      >
        {card.front}
      </Text>
      {showQuestion && (
        <Text
          testID="review-reader-text"
          selectable
          style={{
            fontSize: 20,
            lineHeight: 29,
            padding: 18,
            borderRadius: 18,
            overflow: 'hidden',
            backgroundColor: colors.background,
          }}
        >
          {content}
        </Text>
      )}
    </Sheet>
  );
}
