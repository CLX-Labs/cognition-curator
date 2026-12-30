import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { router } from 'expo-router';
import { AIConsentSheet } from '../../../src/ai-consent-sheet';
import { Choose } from '../../../src/create-choose';
import { Compose } from '../../../src/create-compose';
import { DealingCards, Stage } from '../../../src/create-stages';
import type { HeaderAction, MenuGroup } from '../../../src/header';
import { plural } from '../../../src/forecast';
import { Icon } from '../../../src/icon';
import { KeyboardArea } from '../../../src/keyboard-area';
import LandingShelf from '../../../src/landing-shelf';
import { DeckCover } from '../../../src/deck-cover';
import { useStore } from '../../../src/store';
import { Button, Screen, Text } from '../../../src/ui';
import { useGenerationFlow } from '../../../src/use-generation';
import { useSharedStyles } from '../../../src/shared-styles';
import { useColors } from '../../../src/theme';

/** Pushed, because this tab is the root: dismissing to a deck would replace the tabs. */
const openDeck = (id: string) => router.push({ pathname: '/decks/[id]', params: { id } });

export default function GenerateScreen() {
  const colors = useColors();
  const s = useSharedStyles();
  const { data } = useStore();
  const flow = useGenerationFlow();
  const { state, busy, error, ready, working } = flow;
  const deckId = state?.request.deckId ?? flow.destination?.id;
  const deck = flow.destination ?? state?.newDeck ?? { id: deckId ?? '', name: '' };
  const composing = flow.loaded && !state;
  const conflicted = !!flow.requestedDeck && !!state;
  const selectable =
    state?.job?.candidates.filter((card) => !state.job!.acceptedCandidateIds.includes(card.id)) ??
    [];
  const selected = state?.acceptance?.candidateIds.length ?? state?.selectedIds.length ?? 0;
  const again = state && {
    deckId: state.request.deckId,
    topic: state.topic ?? state.request.prompt,
    count: state.request.count,
  };

  const write: MenuGroup = {
    title: 'Write a card',
    icon: 'pencil',
    items: data.decks.map((item) => ({
      title: item.name,
      onPress: () =>
        router.push({ pathname: '/cards/[id]', params: { id: 'new', deckId: item.id } }),
    })),
  };
  const right: HeaderAction[] = [];
  if (flow.wallet?.enabled)
    right.push({
      label: plural(flow.wallet.available, 'token') + ' available. Open your tokens',
      title: '✦ ' + flow.wallet.available,
      onPress: () => router.push('/tokens'),
    });
  if (conflicted) {
    // The page itself offers what can be done.
  } else if (composing)
    right.push({
      label: 'Make cards yourself',
      icon: 'pencil',
      menu: [
        write,
        {
          items: [
            {
              title: 'Start an empty deck',
              icon: 'plus',
              onPress: () => router.push('/decks/new'),
            },
          ],
        },
      ],
    });
  else if (ready)
    right.push({
      label: selected === selectable.length ? 'Clear all' : 'Select all',
      title: selected === selectable.length ? 'None' : 'All',
      disabled: !!state?.acceptance || busy,
      onPress: () =>
        flow.update({
          ...state!,
          selectedIds: selected === selectable.length ? [] : selectable.map((card) => card.id),
        }),
    });
  const left: HeaderAction[] = [];
  if (!conflicted && state && !state.acceptance && !state.accepted && !busy)
    left.push({
      label: 'Set suggestions aside',
      icon: 'close',
      onPress: () => flow.setAside(),
    });
  else if (flow.fromDeck && deckId && !conflicted)
    left.push({
      label: 'Back to deck',
      icon: 'library',
      onPress: () => openDeck(deckId),
    });

  return (
    <Screen
      fixed
      title={composing ? 'Create' : ready && !conflicted ? selected + ' to keep' : ''}
      left={left}
      right={right}
    >
      <KeyboardArea>
        {(typing) => (
          <>
            {!!error && (
              <View style={[s.row, { justifyContent: 'center', paddingBottom: 8, gap: 8 }]}>
                <Icon name="alert" size={16} color={colors.danger} />
                <Text accessibilityRole="alert" style={{ color: colors.danger, flexShrink: 1 }}>
                  {error}
                </Text>
              </View>
            )}
            {!flow.loaded && !error && <ActivityIndicator style={{ flex: 1 }} color={colors.ink} />}
            {composing && <Compose flow={flow} typing={typing} />}
            {conflicted && (
              <Stage
                art={<DeckCover deck={deck} width={150} />}
                title={
                  state.accepted ? 'Continue to ' + flow.incomingName : 'You have an unfinished set'
                }
                detail={
                  state.accepted
                    ? 'Your cards were added to ' + flow.destinationName + '.'
                    : 'Suggestions for ' +
                      flow.destinationName +
                      ' are still here. You came for ' +
                      flow.incomingName +
                      '.'
                }
              >
                {state.acceptance && !state.accepted ? (
                  <Button
                    title="Finish adding saved cards"
                    loading={busy}
                    onPress={() => void flow.accept()}
                  />
                ) : (
                  <Button
                    title={
                      state.accepted
                        ? 'Generate for ' + flow.incomingName
                        : 'Set aside & switch decks'
                    }
                    loading={busy}
                    onPress={() =>
                      state.accepted
                        ? void flow.clearDraft(flow.requestedDeck, flow.incomingName)
                        : flow.setAside(flow.requestedDeck, flow.incomingName)
                    }
                  />
                )}
                <Button
                  title={state.accepted ? 'Stay with this deck' : 'Review saved suggestions'}
                  variant="ghost"
                  disabled={busy}
                  onPress={flow.stay}
                />
              </Stage>
            )}
            {!conflicted && working && state && (
              <Stage
                art={<DealingCards deck={deck} moving={!error} />}
                title={
                  error
                    ? 'Paused'
                    : state.job?.status === 'queued'
                      ? 'In the queue'
                      : state.job?.status === 'running' || busy
                        ? 'Drafting your cards'
                        : 'Your request is saved'
                }
                detail={error ? 'Your request is saved.' : 'You can leave. They stay saved.'}
              >
                {error ? (
                  <Button
                    title="Retry saved request"
                    icon="sync"
                    variant="secondary"
                    disabled={busy}
                    onPress={() => void flow.resume()}
                  />
                ) : state.job ? (
                  <Button
                    title="Check status"
                    icon="sync"
                    variant="secondary"
                    loading={busy}
                    onPress={() => void flow.resume()}
                  />
                ) : (
                  !busy && (
                    <Button
                      title="Continue saved request"
                      disabled={!flow.consent.allowed}
                      onPress={() => void flow.resume()}
                    />
                  )
                )}
              </Stage>
            )}
            {!conflicted &&
              again &&
              (state?.job?.status === 'failed' || state?.job?.status === 'canceled') && (
                <Stage
                  art={<Icon name="alert" size={64} color={colors.bar} />}
                  title="That did not finish"
                  detail={state.job.error?.message ?? 'This request was canceled.'}
                >
                  <Button
                    title="Try this topic again"
                    icon="sync"
                    loading={busy}
                    onPress={() => flow.generate(again)}
                  />
                  <Button
                    title="Change the topic"
                    variant="ghost"
                    disabled={busy}
                    onPress={() =>
                      void flow.clearDraft(state.newDeck ? null : state.request.deckId, '')
                    }
                  />
                </Stage>
              )}
            {!conflicted && ready && state && (
              <>
                <Choose flow={flow} deck={deck} />
                <View style={{ paddingBottom: 14 }}>
                  <Button
                    title={
                      (state.acceptance ? 'Retry adding ' : 'Add ') +
                      plural(selected, 'card') +
                      (state.acceptance ? '' : ' to deck')
                    }
                    icon="plus"
                    loading={busy}
                    disabled={!selected}
                    onPress={() => void flow.accept()}
                  />
                </View>
              </>
            )}
            {!conflicted && again && state?.accepted && (
              <Stage
                art={
                  <View style={{ width: 200 }}>
                    <LandingShelf play={flow.justAdded} decks={[{ deck }]} />
                  </View>
                }
                title={plural(selected, 'card') + ' added'}
              >
                <Button
                  title="Open deck"
                  icon="library"
                  disabled={busy}
                  onPress={() => openDeck(state.request.deckId)}
                />
                <Button
                  title="Generate more cards"
                  icon="spark"
                  variant="secondary"
                  loading={busy}
                  onPress={() => flow.generate(again)}
                />
                <Button
                  title="New topic"
                  variant="ghost"
                  disabled={busy}
                  onPress={() => void flow.clearDraft()}
                />
              </Stage>
            )}
          </>
        )}
      </KeyboardArea>
      <AIConsentSheet
        open={flow.askingConsent}
        onClose={flow.closeConsent}
        consent={flow.consent}
      />
    </Screen>
  );
}
