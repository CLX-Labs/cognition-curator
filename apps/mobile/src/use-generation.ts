import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useIsFocused } from 'expo-router/react-navigation';
import { generationRequestSchema, type GenerationCandidate } from '@recollect/contracts';
import { useAIConsent } from './ai-consent-ui';
import { AUTOMATIC_ICON, coverFor } from './covers';
import {
  acceptGeneration,
  discardGeneration,
  fetchGeneration,
  generationPrompt,
  prepareGeneration,
  GENERATION_KEY,
  type GenerationWorkflow,
} from './generation';
import { useAppActive, usePolling } from './polling';
import { starterColor } from './starter-topics';
import { useStore } from './store';
import { useTokenWallet } from './tokens-ui';

type Replacement = { deckId: string; topic: string; count: number };

/** Everything Create does: compose a request, follow it, choose from it, add the cards. */
export function useGenerationFlow() {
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
  // Fixed before the deck exists, so the preview and the saved deck share a cover.
  const [draftId, setDraftId] = useState(() => repository?.newId() ?? '');
  const [draftColor, setDraftColor] = useState<string | null>(null);
  const [draftIcon, setDraftIcon] = useState(AUTOMATIC_ICON);
  // The posters land once, when cards are added, not each time a finished set reopens.
  const [justAdded, setJustAdded] = useState(false);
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

  function composeNew() {
    setDeckId('');
    setNewDeck(true);
    setFromDeck(false);
  }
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
      if (!current.current) composeNew();
      setError('This deck is no longer in your library.');
      return;
    }
    if (current.current && current.current.request.deckId !== requestedId) {
      setRequestedDeck(requestedId);
      return;
    }
    setDeckId(deck.id);
    setNewDeck(false);
    if (!current.current) setPrompt(deck.name);
  }, [loaded, params.deckId, params.fromDeck, data.decks]);

  // A starter poster on Today opens here with its topic filled in.
  useEffect(() => {
    if (!loaded || !params.topic) return;
    const topic = params.topic;
    router.setParams({ topic: undefined });
    const start = () => {
      composeNew();
      setPrompt(topic);
      setDraftColor(starterColor(topic) ?? null);
      setDraftIcon(AUTOMATIC_ICON);
    };
    if (!current.current) start();
    // A finished set makes room. An open one is never replaced from outside.
    else if (current.current.accepted)
      void clearDraft().then((cleared) => {
        if (cleared) start();
      });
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

  async function create(replacement?: Replacement) {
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

  /** Without a deck, the next topic starts a new one, so it never lands in the last deck used. */
  async function clearDraft(nextDeckId: string | null = null, nextTopic = '') {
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
      setDeckId(nextDeckId ?? '');
      setNewDeck(!nextDeckId);
      setFromDeck(!!nextDeckId);
      setPrompt(nextTopic);
      setError(null);
      setRequestedDeck(null);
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

  function setAside(nextDeckId: string | null = null, nextTopic = '') {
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
  const [askingConsent, setAskingConsent] = useState(false);
  const waiting = useRef<{ replacement?: Replacement } | null>(null);
  /** Starts a request, asking for permission first when it has not been given. */
  function generate(replacement?: Replacement) {
    if (consent.allowed) return void create(replacement);
    waiting.current = { replacement };
    setAskingConsent(true);
  }
  function closeConsent() {
    waiting.current = null;
    setAskingConsent(false);
  }
  useEffect(() => {
    if (!consent.allowed || !waiting.current) return;
    const { replacement } = waiting.current;
    closeConsent();
    void create(replacement);
  }, [consent.allowed]);

  const ready = state?.job?.status === 'succeeded' && !state.accepted;
  return {
    consent,
    askingConsent,
    closeConsent,
    wallet,
    loaded,
    busy,
    error,
    state,
    ready,
    working: !!state && (!state.job || ['queued', 'running'].includes(state.job.status)),
    // Compose
    prompt,
    setPrompt,
    count,
    setCount,
    newDeck,
    destination,
    destinationName,
    draftCover,
    setDraftColor,
    setDraftIcon,
    saveToNewDeck() {
      if (!newDeck && prompt.trim() === destination?.name) setPrompt('');
      composeNew();
    },
    saveTo(deck: { id: string; name: string }) {
      setNewDeck(false);
      setDeckId(deck.id);
      if (!prompt.trim() || prompt.trim() === destination?.name) setPrompt(deck.name);
    },
    generate,
    // Another deck asked for cards while a set was open
    fromDeck,
    requestedDeck,
    incomingName,
    stay() {
      setRequestedDeck(null);
      setFromDeck(false);
    },
    // Follow and choose
    resume,
    update,
    edit,
    accept,
    justAdded,
    setAside,
    clearDraft,
  };
}
export type GenerationFlow = ReturnType<typeof useGenerationFlow>;
