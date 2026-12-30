import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useIsFocused } from 'expo-router/react-navigation';
import { generationRequestSchema, type GenerationCandidate } from '@recollect/contracts';
import { useStore } from '../../src/store';
import {
  acceptGeneration,
  discardGeneration,
  fetchGeneration,
  generationPrompt,
  prepareGeneration,
  GENERATION_KEY,
  type GenerationWorkflow,
} from '../../src/generation';
import {
  Back,
  Button,
  Choices,
  Field,
  Panel,
  RadioRow,
  Screen,
  TopicInput,
  colors,
  fonts,
  s,
  Text,
} from '../../src/ui';
import { useAppActive, usePolling } from '../../src/polling';
import { AUTOMATIC_ICON, coverFor } from '../../src/covers';
import { CoverEditor } from '../../src/cover-editor';
import { DeckCover } from '../../src/deck-cover';
import { plural } from '../../src/forecast';
import { Icon } from '../../src/icon';
import LandingShelf from '../../src/landing-shelf';
import { PopWhen } from '../../src/motion';
import { Sheet } from '../../src/sheet';
import { starterColor } from '../../src/starter-topics';
import { AIPermissionPanel, useAIConsent } from '../../src/ai-consent-ui';
import { TokenCount, useTokenWallet } from '../../src/tokens-ui';

export default function GenerateScreen() {
  const focused = useIsFocused();
  const active = useAppActive();
  const params = useLocalSearchParams<{ deckId?: string; fromDeck?: string; topic?: string }>();
  const { repository, data, sync, refresh } = useStore();
  const consent = useAIConsent(repository);
  const [deckId, setDeckId] = useState(params.deckId ?? '');
  const [newDeck, setNewDeck] = useState(!params.deckId);
  const [fromDeck, setFromDeck] = useState(params.fromDeck === 'true');
  const [prompt, setPrompt] = useState('');
  const [count, setCount] = useState(5);
  const [state, setState] = useState<GenerationWorkflow | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [requestedDeck, setRequestedDeck] = useState<string | null>(null);
  const [choosingDeck, setChoosingDeck] = useState<'suggest' | 'write' | null>(null);
  // Fixed before the deck exists, so the preview and the saved deck share a cover.
  const [draftId, setDraftId] = useState(() => repository?.newId() ?? '');
  const [draftColor, setDraftColor] = useState<string | null>(null);
  const [draftIcon, setDraftIcon] = useState(AUTOMATIC_ICON);
  // The posters land once, when cards are added, not each time a finished set reopens.
  const [justAdded, setJustAdded] = useState(false);
  const [editingCover, setEditingCover] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [detailsId, setDetailsId] = useState<string | null>(null);
  const current = useRef<GenerationWorkflow | null>(null);
  const writes = useRef<Promise<unknown>>(Promise.resolve());
  const scope = useRef(0);
  const mounted = useRef(false);
  const inFlight = useRef(false);
  const live = (epoch: number) => mounted.current && scope.current === epoch;
  const destination = data.decks.find((deck) => deck.id === (state?.request.deckId ?? deckId));
  const draftCover = { id: draftId, name: prompt.trim(), color: draftColor, icon: draftIcon };
  const wallet = useTokenWallet(state?.accepted ? 'accepted' : state?.job?.id).wallet;
  const destinationName = destination?.name ?? state?.newDeck?.name ?? 'your deck';
  const incomingName = data.decks.find((deck) => deck.id === requestedDeck)?.name ?? 'this deck';

  const update = useCallback(
    (next: GenerationWorkflow) => {
      if (inFlight.current) return;
      current.current = next;
      setState(next);
      const repo = repository;
      const epoch = scope.current;
      if (repo) {
        writes.current = writes.current
          .catch(() => undefined)
          .then(() => repo.setState(GENERATION_KEY, next));
        void writes.current.catch((cause) => {
          if (live(epoch))
            setError(cause instanceof Error ? cause.message : 'Your edits could not be saved.');
        });
      }
    },
    [repository],
  );

  useEffect(() => {
    const epoch = ++scope.current;
    mounted.current = true;
    inFlight.current = false;
    writes.current = Promise.resolve();
    current.current = null;
    setState(null);
    setLoaded(false);
    setBusy(false);
    setError(null);
    if (repository)
      void repository
        .getState<GenerationWorkflow>(GENERATION_KEY)
        .then((saved) => {
          if (!live(epoch)) return;
          current.current = saved;
          setState(saved);
          if (saved) {
            setDeckId(saved.request.deckId);
            setNewDeck(!!saved.newDeck);
            setPrompt(saved.topic ?? saved.request.prompt);
            setCount(saved.request.count);
          }
          setLoaded(true);
        })
        .catch((cause) => {
          if (live(epoch))
            setError(
              cause instanceof Error ? cause.message : 'Your saved draft could not be opened.',
            );
        });
    return () => {
      ++scope.current;
      mounted.current = false;
    };
  }, [repository]);

  useEffect(() => {
    if (!loaded || !params.deckId) return;
    const requestedId = params.deckId;
    const deck = data.decks.find((item) => item.id === requestedId);
    setFromDeck(params.fromDeck === 'true');
    router.setParams({ deckId: undefined, fromDeck: undefined });
    if (!deck) {
      if (!current.current) {
        setDeckId('');
        setNewDeck(false);
        setChoosingDeck('suggest');
      }
      setError('This deck is no longer in your library. Choose another destination.');
      return;
    }
    if (current.current && current.current.request.deckId !== requestedId) {
      setRequestedDeck(requestedId);
      return;
    }
    setDeckId(deck.id);
    setNewDeck(false);
    if (!current.current) setPrompt(deck.name);
    setChoosingDeck(null);
  }, [loaded, params.deckId, params.fromDeck, data.decks]);

  // A starter poster on Today opens here with its topic filled in.
  useEffect(() => {
    if (!loaded || !params.topic) return;
    const topic = params.topic;
    router.setParams({ topic: undefined });
    if (current.current) return;
    setFromDeck(false);
    setNewDeck(true);
    setPrompt(topic);
    setDraftColor(starterColor(topic) ?? null);
    setDraftIcon(AUTOMATIC_ICON);
  }, [loaded, params.topic]);

  const resume = useCallback(
    async (poll = false) => {
      if (
        !repository ||
        !current.current ||
        inFlight.current ||
        (!current.current.job && !consent.allowed)
      )
        return;
      inFlight.current = true;
      const epoch = scope.current;
      if (!poll) setBusy(true);
      setError(null);
      try {
        await writes.current;
        const pending = current.current;
        if (!pending) return;
        if (!pending.job) {
          await prepareGeneration(repository, pending, sync);
          await refresh();
        }
        const next = await fetchGeneration(repository, pending);
        if (live(epoch)) {
          current.current = next;
          setState(next);
        }
      } catch (cause) {
        if (live(epoch))
          setError(
            cause instanceof Error ? cause.message : 'Your request is saved. Retry when connected.',
          );
      } finally {
        if (live(epoch)) {
          inFlight.current = false;
          if (!poll) setBusy(false);
        }
      }
    },
    [repository, sync, refresh, consent.allowed],
  );
  usePolling(
    focused &&
      active &&
      loaded &&
      !!state &&
      !state.accepted &&
      (!state.job || ['queued', 'running'].includes(state.job.status)) &&
      !busy &&
      (!!state.job || consent.allowed) &&
      !error,
    async () => {
      await resume(true);
    },
  );

  async function create(replacement?: { deckId: string; topic: string; count: number }) {
    if (!repository || inFlight.current || !consent.allowed) return;
    if (
      current.current &&
      (!replacement || (current.current.acceptance && !current.current.accepted))
    )
      return;
    inFlight.current = true;
    const epoch = scope.current;
    setBusy(true);
    setError(null);
    try {
      const creatingDeck = !replacement && newDeck;
      const destinationId =
        replacement?.deckId ?? (creatingDeck ? draftId || repository.newId() : deckId);
      const topic = (replacement?.topic ?? prompt).trim();
      const request = generationRequestSchema.parse({
        operationId: repository.newId(),
        deckId: destinationId,
        prompt: generationPrompt(
          topic,
          creatingDeck
            ? []
            : data.cards.filter((card) => card.deckId === destinationId).map((card) => card.front),
        ),
        count: replacement?.count ?? count,
        mode: 'cards',
      });
      const pending: GenerationWorkflow = {
        topic,
        request,
        ...(creatingDeck
          ? {
              newDeck: {
                id: destinationId,
                name: topic.slice(0, 200),
                description: '',
                // Keep the colour that was on screen, even if the name changes later.
                color: coverFor({ ...draftCover, id: destinationId, name: topic }).palette.ground,
                icon: draftIcon,
                isSilenced: false,
                silencedUntil: null,
              },
            }
          : {}),
        job: null,
        drafts: {},
        selectedIds: [],
        acceptance: null,
        accepted: false,
      };
      await writes.current;
      if (replacement && current.current) {
        await discardGeneration(repository, current.current);
        await repository.archive({ generation: current.current });
      }
      await repository.setState(GENERATION_KEY, pending);
      if (!live(epoch)) return;
      current.current = pending;
      setState(pending);
      setDeckId(destinationId);
      setPrompt(topic);
      setNewDeck(creatingDeck);
      if (creatingDeck) {
        setDraftId(repository.newId());
        setDraftColor(null);
        setDraftIcon(AUTOMATIC_ICON);
      }
      await prepareGeneration(repository, pending, sync);
      await refresh();
      const next = await fetchGeneration(repository, pending);
      if (live(epoch)) {
        current.current = next;
        setState(next);
      }
    } catch (cause) {
      if (live(epoch))
        setError(cause instanceof Error ? cause.message : 'Your request could not be started.');
    } finally {
      if (live(epoch)) {
        inFlight.current = false;
        setBusy(false);
      }
    }
  }

  async function accept() {
    if (!repository || !current.current || inFlight.current) return;
    inFlight.current = true;
    const epoch = scope.current;
    setBusy(true);
    setError(null);
    try {
      await writes.current;
      const before = current.current;
      if (!before) return;
      for (const id of before.acceptance?.candidateIds ?? before.selectedIds) {
        const candidate = before.acceptance?.edits[id] ?? before.drafts[id];
        if (!candidate?.front.trim() || !candidate.back.trim())
          throw new Error('Each selected card needs a title and an answer.');
      }
      const pending = before.acceptance
        ? before
        : {
            ...before,
            acceptance: {
              operationId: repository.newId(),
              candidateIds: before.selectedIds,
              edits: before.drafts,
            },
          };
      current.current = pending;
      setState(pending);
      const complete = await acceptGeneration(repository, pending);
      if (!live(epoch)) return;
      current.current = complete;
      setState(complete);
      setJustAdded(true);
      setEditingId(null);
      await refresh();
      void sync({ silent: true });
    } catch (cause) {
      if (live(epoch))
        setError(
          cause instanceof Error
            ? cause.message
            : 'Your selection is saved. Retry to finish adding it.',
        );
    } finally {
      if (live(epoch)) {
        inFlight.current = false;
        setBusy(false);
      }
    }
  }

  async function clearDraft(nextDeckId = deckId, nextTopic = '') {
    if (!repository || inFlight.current) return false;
    const before = current.current;
    if (before?.acceptance && !before.accepted) return false;
    inFlight.current = true;
    const epoch = scope.current;
    setBusy(true);
    try {
      await writes.current;
      if (before) {
        await discardGeneration(repository, before);
        await repository.archive({ generation: before });
      }
      await repository.setState(GENERATION_KEY, null);
      if (!live(epoch)) return false;
      current.current = null;
      setState(null);
      setDeckId(nextDeckId);
      setNewDeck(false);
      setPrompt(nextTopic);
      setError(null);
      setRequestedDeck(null);
      setEditingId(null);
      setDetailsId(null);
      return true;
    } catch (cause) {
      if (live(epoch))
        setError(cause instanceof Error ? cause.message : 'The draft could not be set aside.');
      return false;
    } finally {
      if (live(epoch)) {
        inFlight.current = false;
        setBusy(false);
      }
    }
  }

  function setAside(nextDeckId = state?.request.deckId ?? deckId, nextTopic = '') {
    Alert.alert(
      'Set these suggestions aside?',
      'They stay in your recovery export. No cards will be added.',
      [
        { text: 'Keep reviewing', style: 'cancel' },
        { text: 'Set aside', onPress: () => void clearDraft(nextDeckId, nextTopic) },
      ],
    );
  }
  function edit(
    candidate: GenerationCandidate,
    field: 'front' | 'back' | 'hint' | 'explanation',
    value: string,
  ) {
    if (!current.current || current.current.acceptance || inFlight.current) return;
    update({
      ...current.current,
      drafts: { ...current.current.drafts, [candidate.id]: { ...candidate, [field]: value } },
    });
  }
  const ready = state?.job?.status === 'succeeded' && !state.accepted;
  const selectedCount = state?.acceptance?.candidateIds.length ?? state?.selectedIds.length ?? 0;
  const selectionLabel = selectedCount + (selectedCount === 1 ? ' card' : ' cards');
  const selectableIds =
    state?.job?.candidates
      .filter((card) => !state.job!.acceptedCandidateIds.includes(card.id))
      .map((card) => card.id) ?? [];
  const working = !!state && (!state.job || ['queued', 'running'].includes(state.job.status));
  const composing = loaded && !state;
  function writeCard() {
    if (!newDeck && destination)
      router.push({ pathname: '/cards/[id]', params: { id: 'new', deckId: destination.id } });
    else if (data.decks.length) setChoosingDeck('write');
    else router.push('/decks/new');
  }
  return (
    <Screen
      title={state?.accepted ? 'Added' : ready ? 'Choose your cards' : 'Create'}
      action={<TokenCount wallet={wallet} />}
      subtitle={state ? destinationName : undefined}
      leading={
        fromDeck && !requestedDeck ? (
          <Back
            label="Back to deck"
            onPress={() => router.dismissTo('/decks/' + (state?.request.deckId ?? deckId))}
          />
        ) : undefined
      }
      footer={
        ready ? (
          <Button
            title={
              state.acceptance
                ? 'Retry adding ' + selectionLabel
                : 'Add ' + selectionLabel + ' to deck'
            }
            loading={busy}
            disabled={!selectedCount}
            onPress={() => void accept()}
          />
        ) : undefined
      }
    >
      {!composing && <AIPermissionPanel consent={consent} />}
      {!loaded && !error && <ActivityIndicator color={colors.ink} />}
      {requestedDeck && state && (
        <Panel tint>
          <Text style={s.sectionTitle}>
            {state.accepted ? 'Continue to ' + incomingName : 'You have an unfinished set'}
          </Text>
          <Text style={s.body}>
            {state.accepted
              ? 'Your cards were added to ' + destinationName + '.'
              : 'Saved suggestions for ' +
                destinationName +
                ' are still here. You came to generate for ' +
                incomingName +
                '.'}
          </Text>
          {state.acceptance && !state.accepted ? (
            <>
              <Text style={s.caption}>
                Finish adding the saved selection before switching decks.
              </Text>
              <Button
                title="Finish adding saved cards"
                loading={busy}
                onPress={() => void accept()}
              />
            </>
          ) : (
            <Button
              title={state.accepted ? 'Generate for ' + incomingName : 'Set aside & switch decks'}
              loading={busy}
              onPress={() =>
                state.accepted
                  ? void clearDraft(requestedDeck, incomingName)
                  : setAside(requestedDeck, incomingName)
              }
            />
          )}
          <Button
            title={state.accepted ? 'Stay with this deck' : 'Review saved suggestions'}
            size="compact"
            variant="ghost"
            disabled={busy}
            onPress={() => {
              setRequestedDeck(null);
              setFromDeck(false);
            }}
          />
        </Panel>
      )}
      {error && (
        <Panel>
          <Text accessibilityRole="alert" style={[s.body, { color: colors.danger }]}>
            {error}
          </Text>
          {state && !state.accepted && !ready && (
            <Button
              title="Retry saved request"
              size="compact"
              variant="secondary"
              disabled={busy}
              onPress={() => void resume()}
            />
          )}
          {ready && (
            <Text style={s.caption}>
              Your reviewed selection is saved. Retry below to add it once.
            </Text>
          )}
        </Panel>
      )}
      {composing && (
        <>
          <View style={{ flexDirection: 'row', gap: 18 }}>
            <DeckCover
              deck={
                newDeck
                  ? { ...draftCover, name: draftCover.name || 'Your topic' }
                  : (destination ?? { id: deckId, name: 'Choose a deck' })
              }
              width={148}
              height={196}
            />
            <View style={{ flex: 1, justifyContent: 'space-between', gap: 8 }}>
              <View>
                <Text style={s.body}>Topic</Text>
                <TopicInput
                  value={prompt}
                  editable={!busy}
                  onChangeText={setPrompt}
                  placeholder={newDeck ? 'French verbs' : (destination?.name ?? 'Choose a topic')}
                  accessibilityHint={
                    newDeck
                      ? 'This also becomes the deck’s title.'
                      : 'Keep the deck’s topic, or narrow it to something specific.'
                  }
                  maxLength={newDeck ? 200 : 20000}
                />
              </View>
              {newDeck ? (
                <View style={{ alignSelf: 'flex-start', marginLeft: -10 }}>
                  <Button
                    title="Edit cover"
                    icon="pencil"
                    size="compact"
                    variant="ghost"
                    disabled={busy}
                    onPress={() => setEditingCover(true)}
                  />
                </View>
              ) : (
                <Text style={s.caption}>
                  Adding cards to {destination?.name ?? 'a deck you choose'}.
                </Text>
              )}
            </View>
          </View>
          {!fromDeck && (
            <View style={{ gap: 10 }}>
              <Text style={s.label}>Save to</Text>
              <Choices
                options={[
                  { value: 'new', title: 'New deck' },
                  { value: 'existing', title: 'Existing deck', disabled: !data.decks.length },
                ]}
                selected={newDeck ? 'new' : 'existing'}
                disabled={busy}
                onSelect={(value) => {
                  if (value === 'existing') return setChoosingDeck('suggest');
                  if (!newDeck) setPrompt('');
                  setNewDeck(true);
                }}
              />
            </View>
          )}
          <View style={{ gap: 10 }}>
            <Text style={s.label}>How many cards</Text>
            <Choices<number>
              role="radio"
              options={[5, 6, 7, 8, 9, 10].map((value) => ({
                value,
                title: String(value),
                label: value + ' cards',
              }))}
              selected={count}
              disabled={busy}
              onSelect={(value) => setCount(value)}
            />
          </View>
          <AIPermissionPanel consent={consent} />
          <View style={{ gap: 12 }}>
            <Button
              title={'Suggest ' + count + ' cards'}
              loading={busy}
              disabled={(!newDeck && !deckId) || !prompt.trim() || !consent.allowed}
              onPress={() => void create()}
            />
            <Text style={[s.caption, { fontSize: 15, lineHeight: 21, textAlign: 'center' }]}>
              Choose which to keep before anything is saved. AI can make mistakes.
              {wallet?.enabled ? ' 1 token if you keep any.' : ''}
            </Text>
          </View>
          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              marginHorizontal: -10,
              marginTop: -8,
            }}
          >
            <Button
              title="Write a card"
              icon="pencil"
              size="compact"
              variant="ghost"
              disabled={busy}
              onPress={writeCard}
            />
            <Button
              title="Start an empty deck"
              icon="plus"
              size="compact"
              variant="ghost"
              disabled={busy}
              onPress={() => router.push('/decks/new')}
            />
          </View>
          <Sheet
            open={choosingDeck !== null}
            title={choosingDeck === 'write' ? 'Write a card in' : 'Add suggestions to'}
            onClose={() => setChoosingDeck(null)}
          >
            <View>
              {data.decks.map((deck) => (
                <RadioRow
                  key={deck.id}
                  title={deck.name}
                  selected={choosingDeck === 'suggest' && !newDeck && deckId === deck.id}
                  disabled={busy}
                  media={<DeckCover deck={deck} width={36} />}
                  onPress={() => {
                    setChoosingDeck(null);
                    if (choosingDeck === 'write') {
                      router.push({
                        pathname: '/cards/[id]',
                        params: { id: 'new', deckId: deck.id },
                      });
                      return;
                    }
                    setNewDeck(false);
                    setDeckId(deck.id);
                    setPrompt(deck.name);
                  }}
                />
              ))}
            </View>
          </Sheet>
          <Sheet open={editingCover} title="Cover" onClose={() => setEditingCover(false)}>
            <View style={{ alignItems: 'center' }}>
              <DeckCover
                deck={{ ...draftCover, name: draftCover.name || 'Your topic' }}
                width={132}
                height={174}
              />
            </View>
            <CoverEditor deck={draftCover} onColor={setDraftColor} onIcon={setDraftIcon} />
          </Sheet>
        </>
      )}
      {working && (
        <Panel tint>
          <View style={s.row}>
            {!error && <ActivityIndicator color={colors.ink} />}
            <Text style={[s.sectionTitle, { flex: 1 }]}>
              {error
                ? 'Request paused'
                : state.job?.status === 'queued'
                  ? 'Your cards are in the queue'
                  : state.job?.status === 'running'
                    ? 'Drafting your cards'
                    : busy
                      ? 'Starting your suggestions'
                      : 'Your request is saved'}
            </Text>
          </View>
          <Text style={s.body}>{state.topic ?? state.request.prompt}</Text>
          <Text style={s.caption}>
            You can leave this screen. Your request and suggestions stay saved.
          </Text>
          {state.job && !error && (
            <Button
              title="Check status"
              size="compact"
              variant="secondary"
              loading={busy}
              onPress={() => void resume()}
            />
          )}
          {!state.job && !busy && !error && (
            <Button
              title="Continue saved request"
              size="compact"
              disabled={!consent.allowed}
              onPress={() => void resume()}
            />
          )}
        </Panel>
      )}
      {(state?.job?.status === 'failed' || state?.job?.status === 'canceled') && (
        <Panel>
          <Text style={s.sectionTitle}>These suggestions did not finish</Text>
          <Text style={s.body}>{state.job.error?.message ?? 'This request was canceled.'}</Text>
          <Button
            title="Try this topic again"
            disabled={!consent.allowed}
            loading={busy}
            onPress={() =>
              void create({
                deckId: state.request.deckId,
                topic: state.topic ?? state.request.prompt,
                count: state.request.count,
              })
            }
          />
          <Button
            title="Change the topic"
            size="compact"
            variant="ghost"
            disabled={busy}
            onPress={() => void clearDraft(state.request.deckId, '')}
          />
        </Panel>
      )}
      {ready && state && (
        <>
          <View style={s.between}>
            <Text style={[s.body, { flex: 1 }]}>
              {selectedCount} of {plural(selectableIds.length, 'card')} selected
            </Text>
            <Button
              title={selectedCount === selectableIds.length ? 'Clear all' : 'Select all'}
              size="compact"
              variant="ghost"
              disabled={!!state.acceptance || busy}
              onPress={() =>
                update({
                  ...state,
                  selectedIds: selectedCount === selectableIds.length ? [] : selectableIds,
                })
              }
            />
          </View>
          {state.job!.candidates.map((original, index) => {
            const candidate = state.drafts[original.id] ?? original;
            const selected = state.selectedIds.includes(candidate.id);
            const alreadySaved = state.job!.acceptedCandidateIds.includes(candidate.id);
            const locked = busy || !!state.acceptance || alreadySaved;
            const editing = editingId === candidate.id;
            return (
              <Panel
                key={candidate.id}
                tint={selected}
                style={{
                  gap: 8,
                  padding: 16,
                  borderRadius: 16,
                  borderWidth: 2,
                  borderColor: selected ? colors.ink : colors.line,
                }}
              >
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityLabel={'Select card ' + (index + 1) + ': ' + candidate.front}
                  accessibilityState={{ checked: selected, disabled: locked }}
                  disabled={locked}
                  onPress={() =>
                    update({
                      ...state,
                      selectedIds: selected
                        ? state.selectedIds.filter((id) => id !== candidate.id)
                        : [...state.selectedIds, candidate.id],
                    })
                  }
                  style={[s.between, { minHeight: 44 }]}
                >
                  <Text style={s.caption}>
                    {alreadySaved ? 'Already added' : selected ? 'Keeping' : 'Not keeping'}
                  </Text>
                  <View
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 8,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: selected ? colors.ink : colors.background,
                      borderWidth: 2,
                      borderColor: selected ? colors.ink : colors.faint,
                    }}
                  >
                    <PopWhen when={selected}>
                      <Icon name="check" size={18} color={colors.onInk} />
                    </PopWhen>
                  </View>
                </Pressable>
                {editing ? (
                  <>
                    <Field
                      label="Title"
                      multiline
                      value={candidate.front}
                      editable={!locked}
                      onChangeText={(value) => edit(candidate, 'front', value)}
                      maxLength={20000}
                    />
                    <Field
                      label="Answer"
                      multiline
                      value={candidate.back}
                      editable={!locked}
                      onChangeText={(value) => edit(candidate, 'back', value)}
                      maxLength={30000}
                    />
                    {detailsId === candidate.id && (
                      <>
                        <Field
                          label="Hint"
                          value={candidate.hint}
                          editable={!locked}
                          onChangeText={(value) => edit(candidate, 'hint', value)}
                          maxLength={10000}
                        />
                        <Field
                          label="Explanation"
                          multiline
                          value={candidate.explanation}
                          editable={!locked}
                          onChangeText={(value) => edit(candidate, 'explanation', value)}
                          maxLength={30000}
                        />
                      </>
                    )}
                    <View style={s.between}>
                      <Button
                        title={detailsId === candidate.id ? 'Hide details' : 'Hint & explanation'}
                        size="compact"
                        variant="ghost"
                        onPress={() =>
                          setDetailsId(detailsId === candidate.id ? null : candidate.id)
                        }
                      />
                      <Button
                        title="Done editing"
                        size="compact"
                        variant="secondary"
                        onPress={() => setEditingId(null)}
                      />
                    </View>
                  </>
                ) : (
                  <>
                    <Text style={{ fontFamily: fonts.answer, fontSize: 24, lineHeight: 28 }}>
                      {candidate.front}
                    </Text>
                    <Text style={[s.body, { color: colors.ink }]}>{candidate.back}</Text>
                    {!!candidate.hint && <Text style={s.caption}>Hint: {candidate.hint}</Text>}
                    <View style={{ alignSelf: 'flex-start', marginLeft: -10 }}>
                      <Button
                        title="Edit card"
                        icon="pencil"
                        size="compact"
                        variant="ghost"
                        disabled={locked}
                        onPress={() => setEditingId(candidate.id)}
                      />
                    </View>
                  </>
                )}
              </Panel>
            );
          })}
          {!!state.acceptance && (
            <Text style={s.caption}>
              Your selection is locked while saving. Retry adds these same cards once.
            </Text>
          )}
        </>
      )}
      {state?.accepted && (
        <Panel>
          <LandingShelf
            play={justAdded}
            decks={[
              {
                deck: destination ??
                  state.newDeck ?? { id: state.request.deckId, name: destinationName },
              },
            ]}
          />
          <Text style={[s.metric, { marginTop: 8 }]}>{selectionLabel} added</Text>
          <Text style={[s.body, { marginBottom: 8 }]}>
            {state.newDeck
              ? 'Your new deck is on the shelf, ready to review.'
              : 'They are on the shelf with the rest, ready to review.'}
          </Text>
          <Button
            title="Open deck"
            disabled={busy}
            onPress={() => router.dismissTo('/decks/' + state.request.deckId)}
          />
          <Button
            title="Generate more cards"
            disabled={!consent.allowed}
            variant="secondary"
            loading={busy}
            onPress={() =>
              void create({
                deckId: state.request.deckId,
                topic: state.topic ?? state.request.prompt,
                count: state.request.count,
              })
            }
          />
          <Button
            title="Try a new topic in this deck"
            variant="ghost"
            size="compact"
            disabled={busy}
            onPress={() => void clearDraft(state.request.deckId, '')}
          />
        </Panel>
      )}
      {state && !state.acceptance && !state.accepted && !busy && (
        <Button
          title="Set suggestions aside"
          variant="ghost"
          size="compact"
          onPress={() => setAside()}
        />
      )}
    </Screen>
  );
}
