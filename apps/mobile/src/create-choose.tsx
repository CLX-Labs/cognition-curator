import React, { useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import type { GenerationCandidate } from '@recollect/contracts';
import { fonts, gutter, radius } from './brand';
import { coverFor, type CoverPalette, type CoverSource } from './covers';
import { Icon } from './icon';
import { PopWhen } from './motion';
import { fitPoster } from './poster-type';
import { Sheet } from './sheet';
import { Field, IconButton, Text } from './ui';
import type { GenerationFlow } from './use-generation';
import { createStyles, useColors } from './theme';

/** Suggested cards side by side. Tap one to keep it or leave it; the pencil opens it in full. */
export function Choose({ flow, deck }: { flow: GenerationFlow; deck: CoverSource }) {
  const colors = useColors();
  const styles = useStyles();
  const [room, setRoom] = useState({ width: 390, height: 440 });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const scroller = useRef<ScrollView>(null);
  const state = flow.state!;
  const job = state.job!;
  const { palette } = coverFor(deck);
  const width = Math.min(340, room.width * 0.78);
  const height = Math.min(room.height - 14, 520);
  const step = width + GAP;
  const cards = job.candidates.map((original) => {
    const card = state.drafts[original.id] ?? original;
    const saved = job.acceptedCandidateIds.includes(card.id);
    return {
      card,
      saved,
      kept: state.selectedIds.includes(card.id),
      locked: flow.busy || !!state.acceptance || saved,
    };
  });
  const editing = cards.find(({ card }) => card.id === editingId);
  function toggle(id: string, kept: boolean) {
    flow.update({
      ...state,
      selectedIds: kept
        ? state.selectedIds.filter((item) => item !== id)
        : [...state.selectedIds, id],
    });
  }
  return (
    <View style={{ flex: 1 }}>
      <View
        style={styles.stage}
        onLayout={({ nativeEvent: { layout } }) =>
          setRoom({ width: layout.width, height: layout.height })
        }
      >
        <ScrollView
          ref={scroller}
          horizontal
          showsHorizontalScrollIndicator={false}
          decelerationRate="fast"
          snapToInterval={step}
          onMomentumScrollEnd={({ nativeEvent }) =>
            setPage(Math.round(nativeEvent.contentOffset.x / step))
          }
          contentContainerStyle={{
            gap: GAP,
            alignItems: 'center',
            paddingBottom: 12,
            paddingHorizontal: (room.width - width) / 2,
          }}
        >
          {cards.map(({ card, saved, kept, locked }, index) => (
            <Candidate
              key={card.id}
              card={card}
              index={index}
              size={{ width, height }}
              palette={palette}
              kept={kept}
              saved={saved}
              locked={locked}
              onToggle={() => toggle(card.id, kept)}
              onEdit={() => setEditingId(card.id)}
            />
          ))}
        </ScrollView>
      </View>
      <View style={styles.dots}>
        {cards.map(({ card, kept, saved }, index) => (
          <Pressable
            key={card.id}
            accessible={false}
            hitSlop={8}
            onPress={() => scroller.current?.scrollTo({ x: index * step, animated: true })}
            style={[
              styles.dot,
              { backgroundColor: kept || saved ? palette.ground : colors.surfaceStrong },
              index === page && styles.current,
            ]}
          >
            {(kept || saved) && <Icon name="check" size={11} color={palette.text} weight="heavy" />}
          </Pressable>
        ))}
      </View>
      <CandidateSheet
        card={editing?.card ?? null}
        locked={editing?.locked ?? true}
        onChange={flow.edit}
        onClose={() => setEditingId(null)}
      />
    </View>
  );
}

function Candidate({
  card,
  index,
  size,
  palette,
  kept,
  saved,
  locked,
  onToggle,
  onEdit,
}: {
  card: GenerationCandidate;
  index: number;
  size: { width: number; height: number };
  palette: CoverPalette;
  kept: boolean;
  saved: boolean;
  locked: boolean;
  onToggle(): void;
  onEdit(): void;
}) {
  const colors = useColors();
  const styles = useStyles();
  const on = kept || saved;
  const inner = size.width - 40;
  const question = fitPoster(
    card.front,
    { width: inner, height: size.height * 0.5 - 74 },
    { max: 44, min: 22 },
  );
  const answerLines = Math.max(2, Math.floor((size.height * 0.5 - 76) / 24));
  return (
    <Animated.View style={[size, styles.card]}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel={
          'Select card ' + (index + 1) + ': ' + card.front + '. Answer: ' + card.back
        }
        accessibilityState={{ checked: on, disabled: locked }}
        disabled={locked}
        onPress={onToggle}
        style={{ flex: 1 }}
      >
        <View
          style={[
            styles.front,
            { height: size.height * 0.5, backgroundColor: on ? palette.ground : colors.surface },
          ]}
        >
          <View
            style={[
              styles.check,
              on
                ? { backgroundColor: palette.text, borderColor: palette.text }
                : { borderColor: colors.faint },
            ]}
          >
            <PopWhen when={on}>
              <Icon name="check" size={16} color={palette.ground} weight="heavy" />
            </PopWhen>
          </View>
          <Text
            allowFontScaling={false}
            numberOfLines={question.lines}
            style={{
              fontFamily: fonts.poster,
              fontSize: question.size,
              lineHeight: question.lineHeight,
              color: on ? palette.text : colors.muted,
            }}
          >
            {card.front}
          </Text>
        </View>
        <View style={styles.back}>
          <Text
            numberOfLines={answerLines}
            style={{ fontSize: 18, lineHeight: 24, color: on ? colors.ink : colors.muted }}
          >
            {card.back}
          </Text>
        </View>
      </Pressable>
      <IconButton
        icon="pencil"
        label={'Edit card ' + (index + 1)}
        size={40}
        background={colors.surface}
        disabled={locked}
        onPress={onEdit}
        style={{ position: 'absolute', right: 12, bottom: 12 }}
      />
    </Animated.View>
  );
}

function CandidateSheet({
  card,
  locked,
  onChange,
  onClose,
}: {
  card: GenerationCandidate | null;
  locked: boolean;
  onChange: GenerationFlow['edit'];
  onClose(): void;
}) {
  return (
    <Sheet open={!!card} title="Edit card" detents={['large']} onClose={onClose}>
      {card &&
        (
          [
            ['front', 'Title', 20000],
            ['back', 'Answer', 30000],
            ['hint', 'Hint', 10000],
            ['explanation', 'Explanation', 30000],
          ] as const
        ).map(([field, label, maxLength]) => (
          <Field
            key={card.id + field}
            label={label}
            multiline
            scrollEnabled={false}
            value={card[field]}
            editable={!locked}
            maxLength={maxLength}
            onChangeText={(value) => onChange(card, field, value)}
            style={field === 'hint' && { minHeight: 48 }}
          />
        ))}
    </Sheet>
  );
}

const GAP = 14;
const useStyles = createStyles((colors) => ({
  stage: { flex: 1, minHeight: 0, marginHorizontal: -gutter },
  card: {
    borderRadius: radius.control + 6,
    backgroundColor: colors.background,
    boxShadow: '0 8px 24px rgba(17, 17, 17, 0.14)',
  },
  front: {
    padding: 20,
    gap: 14,
    borderTopLeftRadius: radius.control + 6,
    borderTopRightRadius: radius.control + 6,
    overflow: 'hidden',
  },
  back: { flex: 1, padding: 20, paddingTop: 18 },
  check: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 7, paddingVertical: 14 },
  dot: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  current: { transform: [{ scale: 1.25 }] },
}));
