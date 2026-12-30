import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useStore } from '../../src/store';
import AnswerGenerator from '../../src/answer-generator';
import { saveCardDraft } from '../../src/card-draft';
import { gutter, radius } from '../../src/brand';
import { coverFor } from '../../src/covers';
import { Icon } from '../../src/icon';
import { KeyboardArea } from '../../src/keyboard-area';
import { Sheet } from '../../src/sheet';
import { Button, Empty, Field, Screen, Text, fonts, reportError } from '../../src/ui';
import { useSharedStyles } from '../../src/shared-styles';
import { createStyles, useColors } from '../../src/theme';
import { Alert } from '../../src/alert';

export default function CardEditor() {
  const colors = useColors();
  const s = useSharedStyles();
  const styles = useStyles();
  const { id, deckId } = useLocalSearchParams<{ id: string; deckId?: string }>();
  const { data, repository, mutate } = useStore();
  const existing = data.cards.find((card) => card.id === id);
  const [baseline] = useState(existing);
  const [draftCardId, setDraftCardId] = useState(() => existing?.id ?? repository?.newId() ?? '');
  const [answerDraftId, setAnswerDraftId] = useState(existing?.id ?? 'new');
  const [front, setFront] = useState(existing?.front ?? '');
  const [back, setBack] = useState(existing?.back ?? '');
  const [hint, setHint] = useState(existing?.hint ?? '');
  const [explanation, setExplanation] = useState(existing?.explanation ?? '');
  const [tags, setTags] = useState(existing?.tags.join(', ') ?? '');
  const [busy, setBusy] = useState(false);
  const [answerPending, setAnswerPending] = useState(false);
  const [answerAccepting, setAnswerAccepting] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [aiGenerated, setAiGenerated] = useState(existing?.aiGenerated ?? false);
  const questionRef = useRef<TextInput>(null);
  const saving = useRef(false);
  const focusNext = useRef(false);
  useEffect(() => {
    if (!focusNext.current) return;
    focusNext.current = false;
    questionRef.current?.focus();
  }, [draftCardId]);
  const parentId = baseline?.deckId ?? deckId;
  const parent = data.decks.find((deck) => deck.id === parentId);
  const ready = !!front.trim() && !!back.trim() && !!parent && !answerPending;
  const hasChanges =
    front !== (baseline?.front ?? '') ||
    back !== (baseline?.back ?? '') ||
    hint !== (baseline?.hint ?? '') ||
    explanation !== (baseline?.explanation ?? '') ||
    tags !== (baseline?.tags.join(', ') ?? '') ||
    aiGenerated !== (baseline?.aiGenerated ?? false);
  function confirmExit() {
    if (busy) return;
    const exit = () => router.dismissTo({ pathname: '/decks/[id]', params: { id: parentId! } });
    if (!hasChanges) return exit();
    Alert.alert(
      'Discard unsaved edits?',
      'Your saved cards and answer requests will remain available.',
      [
        { text: 'Keep editing', style: 'cancel' },
        { text: 'Discard edits', style: 'destructive', onPress: exit },
      ],
    );
  }
  async function save(addAnother = false) {
    if (!parentId || !repository || !ready || saving.current) return;
    saving.current = true;
    setBusy(true);
    try {
      await mutate((repo) =>
        saveCardDraft(
          repo,
          {
            id: draftCardId,
            deckId: parentId,
            front: front.trim(),
            back: back.trim(),
            hint,
            explanation,
            tags: tags
              .split(',')
              .map((tag) => tag.trim())
              .filter(Boolean),
            aiGenerated,
          },
          baseline,
          answerDraftId,
        ),
      );
      if (addAnother) {
        focusNext.current = true;
        const nextId = repository.newId();
        setDraftCardId(nextId);
        setAnswerDraftId(nextId);
        setFront('');
        setBack('');
        setHint('');
        setExplanation('');
        setTags('');
        setAiGenerated(false);
        setAnswerPending(false);
        setDetailsOpen(false);
        setSavedNotice('Saved');
      } else router.dismissTo({ pathname: '/decks/[id]', params: { id: parentId } });
    } catch (error) {
      reportError(error);
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }
  const unavailable = id !== 'new' && !existing;
  if (unavailable || !parent)
    return (
      <Screen>
        <Empty
          title={unavailable ? 'This card is unavailable' : 'Choose a deck first'}
          detail={unavailable ? 'It may have been removed on another device.' : undefined}
          art={<Icon name="today" size={56} color={colors.bar} />}
          action={<Button title="Library" onPress={() => router.dismissTo('/decks')} />}
        />
      </Screen>
    );
  function confirmDelete() {
    if (!existing) return;
    Alert.alert('Delete this card?', 'The card will be removed from your active library.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () =>
          void mutate((repo) => repo.remove('card', existing.id, baseline ?? existing))
            .then(() => router.dismissTo({ pathname: '/decks/[id]', params: { id: parentId! } }))
            .catch(reportError),
      },
    ]);
  }
  const { palette } = coverFor(parent);
  const locked = busy || answerAccepting;
  return (
    <Screen
      fixed
      cover={palette}
      title={parent.name}
      gesture={!hasChanges}
      left={[{ label: 'Close', icon: 'close', onPress: confirmExit }]}
      right={[
        ...(existing
          ? [
              {
                label: 'Card options',
                icon: 'more' as const,
                menu: [
                  {
                    items: [
                      {
                        title: 'Delete card',
                        icon: 'trash' as const,
                        destructive: true,
                        disabled: busy,
                        onPress: confirmDelete,
                      },
                    ],
                  },
                ],
              },
            ]
          : []),
        {
          label: existing ? 'Save changes' : 'Save card',
          title: 'Save',
          prominent: true,
          disabled: !ready || busy,
          onPress: () => void save(),
        },
      ]}
    >
      <KeyboardArea>
        {() => (
          <>
            <TextInput
              ref={questionRef}
              accessibilityLabel={baseline?.aiGenerated ? 'Title' : 'Question'}
              placeholder="Question"
              placeholderTextColor={palette.text + '80'}
              selectionColor={palette.mark}
              multiline
              autoFocus={!existing}
              maxLength={20000}
              value={front}
              editable={!locked}
              onChangeText={(value) => {
                setFront(value);
                setSavedNotice(null);
              }}
              style={[styles.question, { color: palette.text }]}
            />
            <View style={styles.sheet}>
              {/* White to the bottom of the page, behind the keyboard too. */}
              <View pointerEvents="none" style={styles.below} />
              <TextInput
                accessibilityLabel="Answer"
                placeholder="Answer"
                placeholderTextColor={colors.faint}
                selectionColor={colors.accent}
                multiline
                maxLength={30000}
                value={back}
                editable={!locked}
                onChangeText={setBack}
                style={styles.answer}
              />
              {answerPending && (
                <Text style={s.caption}>
                  Wait for the answer, or choose Set aside in the draft to save your own.
                </Text>
              )}
              {savedNotice && (
                <View accessibilityLiveRegion="polite" style={[s.row, { gap: 6 }]}>
                  <Icon name="check" size={14} color={colors.accent} weight="heavy" />
                  <Text style={{ fontSize: 15, fontWeight: '600' }}>{savedNotice}</Text>
                </View>
              )}
              <View style={styles.tools}>
                <AnswerGenerator
                  cardId={answerDraftId}
                  deckId={parentId!}
                  question={front}
                  onPendingChange={setAnswerPending}
                  onAcceptingChange={setAnswerAccepting}
                  onRestoreQuestion={setFront}
                  confirmUse={(answer) => {
                    if (back.trim() && back !== answer)
                      return new Promise<boolean>((resolve) =>
                        Alert.alert(
                          'Replace your answer?',
                          'Your current answer will be replaced with this draft. You can edit it before saving.',
                          [
                            { text: 'Keep mine', style: 'cancel', onPress: () => resolve(false) },
                            { text: 'Use draft', onPress: () => resolve(true) },
                          ],
                          { cancelable: true, onDismiss: () => resolve(false) },
                        ),
                      );
                    return Promise.resolve(true);
                  }}
                  onUse={(answer) => {
                    setBack(answer);
                    setAiGenerated(true);
                  }}
                />
                <Button
                  fit
                  title="Details"
                  label="Hint, explanation and tags"
                  icon="hint"
                  variant="secondary"
                  size="compact"
                  disabled={busy}
                  onPress={() => setDetailsOpen(true)}
                />
                {!existing && (
                  <Button
                    fit
                    title="Next"
                    label="Save & add another"
                    icon="plus"
                    variant="solid"
                    size="compact"
                    disabled={!ready}
                    loading={busy}
                    onPress={() => void save(true)}
                  />
                )}
              </View>
            </View>
          </>
        )}
      </KeyboardArea>
      <Sheet open={detailsOpen} title="Details" onClose={() => setDetailsOpen(false)}>
        <Field
          label="Hint"
          value={hint}
          maxLength={10000}
          editable={!busy}
          onChangeText={setHint}
        />
        <Field
          label="Explanation"
          value={explanation}
          multiline
          scrollEnabled={false}
          maxLength={30000}
          editable={!busy}
          onChangeText={setExplanation}
        />
        <Field
          label="Tags, separated by commas"
          value={tags}
          editable={!busy}
          onChangeText={setTags}
        />
      </Sheet>
    </Screen>
  );
}

const useStyles = createStyles((colors) => ({
  question: {
    flex: 0.8,
    fontFamily: fonts.poster,
    fontSize: 36,
    lineHeight: 39,
    paddingTop: 8,
    paddingBottom: 12,
    textAlignVertical: 'top',
  },
  sheet: {
    flex: 1,
    gap: 8,
    marginHorizontal: -gutter,
    paddingHorizontal: gutter,
    paddingTop: 16,
    paddingBottom: 12,
    backgroundColor: colors.background,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
  },
  below: {
    position: 'absolute',
    top: 60,
    bottom: -600,
    left: 0,
    right: 0,
    backgroundColor: colors.background,
  },
  answer: { flex: 1, fontSize: 21, lineHeight: 28, color: colors.ink, textAlignVertical: 'top' },
  tools: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
}));
