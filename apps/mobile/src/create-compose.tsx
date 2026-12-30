import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { fonts, radius } from './brand';
import { CoverEditor } from './cover-editor';
import { coverFor } from './covers';
import { CoverArt, CoverEdge } from './deck-cover';
import { fitPoster } from './poster-type';
import { Sheet } from './sheet';
import { useStore } from './store';
import { Button, IconButton, MenuButton, Text } from './ui';
import type { GenerationFlow } from './use-generation';
import { useReducedMotion } from './use-reduced-motion';
import { useSharedStyles } from './shared-styles';
import { useColors } from './theme';

const ideas = ['French verbs', 'World capitals', 'Guitar chords', 'Coffee basics', 'Bird calls'];

/** An example topic that changes while the poster is still blank. */
function useIdea(active: boolean) {
  const reduceMotion = useReducedMotion();
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (!active || reduceMotion) return;
    const timer = setInterval(() => setIndex((value) => (value + 1) % ideas.length), 2600);
    return () => clearInterval(timer);
  }, [active, reduceMotion]);
  return ideas[index]!;
}

/** One poster to fill in: the topic is typed straight onto the new deck's cover. */
export function Compose({
  flow,
  typing,
}: {
  flow: GenerationFlow;
  /** The keyboard is up: only the poster and the button stay. */
  typing: boolean;
}) {
  const colors = useColors();
  const s = useSharedStyles();
  const { data } = useStore();
  const [editingCover, setEditingCover] = useState(false);
  const [room, setRoom] = useState({ width: 300, height: 380 });
  const input = useRef<TextInput>(null);
  const { prompt, newDeck, destination, busy, count } = flow;
  const idea = useIdea(newDeck && !prompt);
  const cover = coverFor(newDeck || !destination ? flow.draftCover : destination);

  const height = Math.min(room.height, 440);
  const width = Math.round(Math.min(room.width, height * 0.8, 330));
  const pad = Math.round(width * 0.07);
  const inner = width - pad * 2;
  // The keyboard takes the drawing's place on short screens.
  const art = height > 230 ? Math.round(inner * 0.86) : 0;
  const suggestion = newDeck ? idea : (destination?.name ?? '');
  const shown = prompt || suggestion;
  const title = fitPoster(
    shown,
    { width: inner - 4, height: height - pad * 2 - art * 0.6 },
    { max: width * 0.22, min: 22 },
  );
  const topic = {
    fontFamily: fonts.poster,
    fontSize: title.size,
    lineHeight: title.lineHeight,
    color: cover.palette.text,
  };
  return (
    <View style={[{ flex: 1 }, typing && { gap: 18, paddingBottom: 12 }]}>
      <View
        style={styles.stage}
        onLayout={({ nativeEvent: { layout } }) =>
          setRoom({ width: layout.width, height: layout.height })
        }
      >
        <View
          style={[
            styles.poster,
            { width, height, padding: pad, backgroundColor: cover.palette.ground },
          ]}
        >
          {/* Not the input's own placeholder, which stays where the first one was laid out. */}
          {!prompt && (
            <Text
              allowFontScaling={false}
              accessible={false}
              pointerEvents="none"
              style={[
                topic,
                { position: 'absolute', top: pad, left: pad, width: inner, opacity: 0.5 },
              ]}
            >
              {suggestion}
            </Text>
          )}
          <TextInput
            ref={input}
            multiline
            submitBehavior="blurAndSubmit"
            returnKeyType="done"
            accessibilityLabel="Topic"
            accessibilityHint={
              newDeck
                ? 'This also becomes the deck’s title.'
                : 'Keep the deck’s topic, or narrow it to something specific.'
            }
            value={prompt}
            editable={!busy}
            onChangeText={flow.setPrompt}
            selectionColor={cover.palette.mark}
            maxLength={newDeck ? 200 : 20000}
            allowFontScaling={false}
            style={[topic, { flex: 1, padding: 0, textAlignVertical: 'top' }]}
          />
          {art > 0 && <CoverArt cover={cover} width={art} style={{ alignSelf: 'center' }} />}
          <CoverEdge />
          {newDeck && (
            <IconButton
              icon="palette"
              label="Edit cover"
              size={44}
              background={colors.raised}
              disabled={busy}
              onPress={() => {
                input.current?.blur();
                setEditingCover(true);
              }}
              style={styles.edit}
            />
          )}
        </View>
      </View>
      <View style={[styles.choices, typing && { display: 'none' }]}>
        <MenuButton
          title={newDeck ? 'New deck' : (destination?.name ?? 'New deck').slice(0, 24)}
          icon="library"
          label={'Save to: ' + (newDeck ? 'new deck' : destination?.name)}
          disabled={busy}
          items={[
            { title: 'New deck', selected: newDeck, onPress: flow.saveToNewDeck },
            ...data.decks.map((deck) => ({
              title: deck.name,
              selected: !newDeck && destination?.id === deck.id,
              onPress: () => flow.saveTo(deck),
            })),
          ]}
        />
        <MenuButton
          title={count + ' cards'}
          icon="today"
          label={'How many cards: ' + count}
          disabled={busy}
          items={[5, 6, 7, 8, 9, 10].map((value) => ({
            title: value + ' cards',
            selected: value === count,
            onPress: () => flow.setCount(value),
          }))}
        />
      </View>
      <Button
        title={'Suggest ' + count + ' cards'}
        icon="spark"
        loading={busy}
        disabled={(!newDeck && !destination) || !prompt.trim()}
        onPress={() => {
          input.current?.blur();
          flow.generate();
        }}
      />
      <Text
        maxFontSizeMultiplier={1.5}
        style={[s.caption, styles.note, typing && { display: 'none' }]}
      >
        AI can make mistakes. You choose what to keep.
        {flow.wallet?.enabled ? ' 1 token if you keep any.' : ''}
      </Text>
      <Sheet open={editingCover} title="Cover" onClose={() => setEditingCover(false)}>
        <CoverEditor
          deck={flow.draftCover}
          onColor={flow.setDraftColor}
          onIcon={flow.setDraftIcon}
        />
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { flex: 1, minHeight: 0, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  poster: { borderRadius: radius.cover, boxShadow: '0 12px 28px rgba(17, 17, 17, 0.18)' },
  edit: {
    position: 'absolute',
    right: -14,
    bottom: -14,
    boxShadow: '0 3px 10px #11111133',
    borderRadius: 22,
  },
  choices: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
    paddingTop: 22,
    paddingBottom: 14,
  },
  note: { textAlign: 'center', paddingTop: 8, paddingBottom: 10 },
});
