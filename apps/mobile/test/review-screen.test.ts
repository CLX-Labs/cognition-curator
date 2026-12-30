import React from 'react';
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  defaultReviewSettingsInput,
  type Card,
  type Deck,
  type ReviewSettings,
} from '@recollect/contracts';
import { initialSchedule } from '@recollect/scheduler';
import type { LocalSnapshot, Repository } from '../src/repository';

const rig = vi.hoisted(() => ({
  data: null as LocalSnapshot | null,
  params: {} as {
    practice?: string;
    deckId?: string;
    categoryId?: string;
    cardId?: string;
    id?: string;
  },
  mutate: vi.fn<(work: (repository: Repository) => Promise<unknown>) => Promise<unknown>>(),
  rate: vi.fn<(...args: unknown[]) => Promise<unknown>>(),
  scrollTo: vi.fn(),
  alert: vi.fn(),
  replace: vi.fn(),
  haptic: vi.fn<(remembered: boolean) => void>(),
  revealHaptic: vi.fn<() => void>(),
  cancelHaptic: vi.fn<() => void>(),
  setActiveHaptic: vi.fn<(active: boolean) => void>(),
  appState: 'active',
  appStateChange: null as ((state: string) => void) | null,
  removeAppStateListener: vi.fn(),
  focusEffect: null as (() => void | (() => void)) | null,
  blur: null as (() => void) | null,
  reduceMotion: true,
  timing: vi.fn(),
  syncState: 'idle' as 'idle' | 'syncing' | 'offline',
}));
vi.mock('../src/review-haptics', () => ({
  createReviewHaptics: () => ({
    answer: rig.haptic,
    reveal: rig.revealHaptic,
    cancel: rig.cancelHaptic,
    setActive: rig.setActiveHaptic,
  }),
}));
vi.mock('../src/store', () => ({
  useStore: () => ({
    data: rig.data,
    mutate: rig.mutate,
    syncState: rig.syncState,
    sync: vi.fn(),
  }),
}));
vi.mock('expo-router', () => ({
  useLocalSearchParams: () => rig.params,
  useNavigation: () => ({ getState: () => undefined }),
  Stack: {
    Screen: ({ options }: { options: { title: string } }) =>
      React.createElement('text', {}, options.title),
    Toolbar: () => null,
  },
  useFocusEffect: (effect: () => void | (() => void)) => {
    React.useEffect(() => {
      rig.focusEffect = effect;
      const cleanup = effect();
      rig.blur = typeof cleanup === 'function' ? cleanup : null;
      return cleanup;
    }, [effect]);
  },
  router: {
    canGoBack: () => true,
    back: vi.fn(),
    replace: rig.replace,
    dismissTo: vi.fn(),
    navigate: vi.fn(),
  },
}));
vi.mock('@expo/ui/swift-ui', async () => (await import('./native-doubles')).swiftUI);
vi.mock('@expo/ui/swift-ui/modifiers', async () => (await import('./native-doubles')).modifiers);
vi.mock('expo-symbols', () => ({ SymbolView: () => null }));
vi.mock('expo-glass-effect', () => ({ isLiquidGlassAvailable: () => true }));
vi.mock('react-native', async () => {
  const host =
    (name: string) =>
    ({ children, ...props }: { children?: React.ReactNode }) =>
      React.createElement(name, props, children);
  return {
    ...(await import('./native-doubles')).appearance,
    View: host('view'),
    Text: host('text'),
    TextInput: host('input'),
    Pressable: host('pressable'),
    RefreshControl: () => null,
    ScrollView: React.forwardRef(({ children, ...props }: { children?: React.ReactNode }, ref) => {
      React.useImperativeHandle(ref, () => ({ scrollTo: rig.scrollTo }));
      return React.createElement('scroll', props, children);
    }),
    ActivityIndicator: host('spinner'),
    Image: host('image'),
    StatusBar: host('status-bar'),
    AppState: {
      get currentState() {
        return rig.appState;
      },
      addEventListener: (_event: string, listener: (state: string) => void) => {
        rig.appStateChange = listener;
        return { remove: rig.removeAppStateListener };
      },
    },
    Modal: host('modal'),
    useWindowDimensions: () => ({ width: 375, height: 667, scale: 2, fontScale: 1 }),
    AccessibilityInfo: {
      isReduceMotionEnabled: () => Promise.resolve(rig.reduceMotion),
      addEventListener: () => ({ remove: vi.fn() }),
    },
    Animated: {
      createAnimatedComponent: <T>(component: T) => component,
      View: host('animated-view'),
      Value: class {
        setValue() {}
        stopAnimation() {}
        interpolate() {
          return 0;
        }
      },
      spring: () => ({ start() {}, stop() {} }),
      timing: rig.timing,
    },
    Easing: { cubic: {}, out: () => ({}) },
    PanResponder: { create: (handlers: unknown) => ({ panHandlers: handlers }) },
    Alert: { alert: rig.alert },
    StyleSheet: {
      absoluteFill: {},
      create: <T>(styles: T) => styles,
      flatten: (styles: unknown) =>
        Array.isArray(styles)
          ? Object.assign({}, ...styles.flat(Infinity).filter(Boolean))
          : styles,
    },
  };
});
vi.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: { children?: React.ReactNode }) =>
    React.createElement('safe-area-provider', null, children),
  SafeAreaView: ({ children, ...props }: { children?: React.ReactNode }) =>
    React.createElement('safe-area', props, children),
}));
import { Animated } from 'react-native';
import { router } from 'expo-router';
import LandingShelf from '../src/landing-shelf';
import SessionComplete, { EXIT_DELAY } from '../src/session-complete';
import ReviewCard from '../src/review-card';
import ReviewScreen from '../src/review-screen';
import { Screen, SyncNotice } from '../src/ui';

const timestamp = '2026-10-13T12:00:00.000Z';
const deck: Deck = {
  id: 'a0000000-0000-4000-8000-000000000000',
  ownerId: 'b0000000-0000-4000-8000-000000000000',
  name: 'Literature',
  description: '',
  color: '#CF3319',
  icon: '▤',
  isSilenced: false,
  silencedUntil: null,
  version: 1,
  createdAt: timestamp,
  updatedAt: timestamp,
  deletedAt: null,
};
function card(id: string, front: string, back: string): Card {
  return {
    id,
    ownerId: deck.ownerId,
    deckId: deck.id,
    front,
    back,
    hint: 'A nineteenth-century English novelist.',
    explanation: '',
    tags: [],
    aiGenerated: false,
    schedule: initialSchedule(timestamp),
    version: 1,
    createdAt: timestamp,
    updatedAt: timestamp,
    deletedAt: null,
  };
}
const first = card(
  'c0000000-0000-4000-8000-000000000000',
  'Who wrote Pride and Prejudice?',
  'Jane Austen.',
);
const second = card(
  'd0000000-0000-4000-8000-000000000000',
  'Who wrote Jane Eyre?',
  'Charlotte Brontë.',
);
let renderer: ReactTestRenderer | null = null;
async function mount() {
  await act(async () => {
    renderer = create(React.createElement(ReviewScreen));
  });
}
const content = (node: ReactTestInstance) =>
  node
    .findAllByType('text')
    .flatMap((item) => item.children)
    .join('');
/** A control by its accessible name: an explicit label, or its visible text. */
function find(title: string | RegExp) {
  return renderer!.root.findAllByType('pressable').find((node) => {
    const name = node.props.accessibilityLabel ?? content(node);
    return typeof title === 'string' ? name === title : title.test(name);
  });
}
function button(title: string | RegExp) {
  const result = find(title);
  expect(result, 'Expected an action titled ' + title).toBeDefined();
  return result!;
}
async function press(title: string | RegExp) {
  await act(async () => {
    button(title).props.onPress();
  });
}
/** Rating areas exist only beside an answer, so reveal it first when needed. */
async function rate(remembered: boolean) {
  const title = remembered ? 'I remember' : 'Not sure';
  if (!find(title)) await flip();
  if (find(title)) await press(title);
}
function controls(): ReactTestInstance[] {
  return renderer!.root
    .findAll((node) => node.type === 'view' && node.props.testID === 'review-controls')[0]!
    .findAllByType('pressable');
}
/** What the page says: visible text, or the spoken label that stands in for it. */
function text() {
  return renderer!.root
    .findAllByType('text')
    .flatMap((node) => node.props.accessibilityLabel ?? node.children)
    .join(' ')
    .replace(/\s+/g, ' ');
}
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(timestamp));
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  rig.params = { deckId: deck.id };
  rig.syncState = 'idle';
  rig.appState = 'active';
  rig.appStateChange = null;
  rig.focusEffect = null;
  rig.blur = null;
  rig.reduceMotion = true;
  rig.timing.mockImplementation(() => ({ start() {}, stop() {} }));
  rig.data = { decks: [deck], cards: [first, second], reviews: [], pending: 0, issues: [] };
  rig.rate.mockResolvedValue(undefined);
  rig.mutate.mockImplementation(async (work) =>
    work({ rateCard: rig.rate } as unknown as Repository),
  );
});

function categoryLibrary() {
  const categoryId = 'f0000000-0000-4000-8000-000000000000';
  const otherDeck = {
    ...deck,
    id: 'e0000000-0000-4000-8000-000000000000',
    name: 'Outside this category',
  };
  const settings: ReviewSettings = {
    ...defaultReviewSettingsInput(deck.ownerId),
    ownerId: deck.ownerId,
    version: 1,
    createdAt: timestamp,
    updatedAt: timestamp,
    deletedAt: null,
    categories: [
      {
        id: categoryId,
        name: 'Jeopardy trivia',
        color: '#DDD9E8',
        reviewEnabled: true,
        cadence: {
          againDays: 5,
          hardDays: 5,
          goodDays: 10,
          easyDays: 20,
          maxIntervalDays: 100,
          growIntervals: false,
        },
      },
    ],
    deckCategories: { [deck.id]: categoryId },
  };
  rig.data = {
    decks: [deck, otherDeck],
    cards: [first, { ...second, deckId: otherDeck.id }],
    reviews: [],
    pending: 0,
    issues: [],
    reviewSettings: settings,
  };
  rig.params = { categoryId };
  return { categoryId, settings, otherDeck };
}

it.each([false, true])(
  'limits category sessions to their decks, including free practice (practice=%s)',
  async (practice) => {
    categoryLibrary();
    rig.params.practice = String(practice);
    await mount();
    expect(text()).toContain(first.front);
    expect(text()).not.toContain(second.front);
    await flip();
    expect(button('Not sure').props.accessibilityHint).toBe('Back in 5 days');
    expect(button('I remember').props.accessibilityHint).toBe('Back in 10 days');
    expect(text()).toContain('10 days');
    await swipe(140);
    expect(rig.rate).toHaveBeenCalledExactlyOnceWith(first.id, 'good', 0);
    expect(text()).toContain(practice ? 'Practice complete' : 'Session complete');
    expect(text()).not.toContain(second.front);
    await elapse(EXIT_DELAY);
    expect(button('Back to category')).toBeDefined();
  },
);

it('removes a category from an open due session as soon as its review gate is paused', async () => {
  const { settings } = categoryLibrary();
  await mount();
  await flip();
  const oldAnswer = button('I remember').props.onPress;
  rig.data = {
    ...rig.data!,
    reviewSettings: {
      ...settings,
      categories: settings.categories.map((category) => ({ ...category, reviewEnabled: false })),
    },
  };
  await act(async () => {
    renderer!.update(React.createElement(ReviewScreen));
  });
  await act(async () => {
    oldAnswer();
  });
  expect(rig.rate).not.toHaveBeenCalled();
  expect(text()).not.toContain(first.front);
  expect(button('Practice all cards')).toBeDefined();
});

it('never pulls a card moved into a category into an already started category session', async () => {
  const { settings, categoryId, otherDeck } = categoryLibrary();
  await mount();
  rig.data = {
    ...rig.data!,
    reviewSettings: {
      ...settings,
      deckCategories: { ...settings.deckCategories, [otherDeck.id]: categoryId },
    },
  };
  await act(async () => renderer!.update(React.createElement(ReviewScreen)));
  await swipe(140);
  expect(text()).toContain('Session complete');
  expect(text()).not.toContain(second.front);
});

it('does not leak another category into a removed category session or its practice fallback', async () => {
  const { settings } = categoryLibrary();
  await mount();
  rig.data = { ...rig.data!, reviewSettings: { ...settings, categories: [], deckCategories: {} } };
  await act(async () => renderer!.update(React.createElement(ReviewScreen)));
  expect(text()).toContain('Session complete');
  expect(find('Practice all cards')).toBeUndefined();
  expect(rig.rate).not.toHaveBeenCalled();
});
afterEach(async () => {
  await act(async () => {
    renderer?.unmount();
  });
  renderer = null;
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function cardView() {
  return renderer!.root.findByProps({ testID: 'review-card' }).findByType('pressable');
}
function gestureView() {
  return renderer!.root.findByProps({ testID: 'review-gesture' }).findByType('animated-view');
}
function feedback() {
  return renderer!.root.findAll(
    (node) => typeof node.type === 'string' && node.props.testID === 'review-feedback',
  );
}
async function elapse(milliseconds: number) {
  await act(async () => {
    vi.advanceTimersByTime(milliseconds);
  });
}
async function flip() {
  await act(async () => cardView().props.onPress());
}
function reader() {
  return renderer!.root.findByType('modal');
}
function readingText() {
  return reader().findByProps({ testID: 'review-reader-text' }).findByType('text');
}
const closeReader = () => press('Close');
async function swipe(dx: number, dy = 0, vx = 0) {
  const gesture = gestureView();
  await act(async () => {
    gesture.props.onPanResponderGrant();
    gesture.props.onPanResponderMove(null, { dx, dy, vx, numberActiveTouches: 1 });
    gesture.props.onPanResponderRelease(null, { dx, dy, vx });
  });
}
function actions() {
  return controls().map((node) => node.props.accessibilityLabel ?? content(node));
}

it.each([false, true])(
  'keeps the review and its ending on fixed pages, without a scroll view (practice=%s)',
  async (practice) => {
    if (practice) rig.params.practice = 'true';
    await mount();
    expect(renderer!.root.findAllByType('scroll')).toHaveLength(0);
    await swipe(140);
    expect(renderer!.root.findAllByType('scroll')).toHaveLength(0);
    expect(text()).toContain(second.front);
    await swipe(-140);
    expect(text()).toContain(practice ? 'Practice complete' : 'Session complete');
    expect(renderer!.root.findAllByType('scroll')).toHaveLength(0);
    expect(
      renderer!.root.findAll(
        (node) => typeof node.type === 'string' && node.props.testID === 'review-gesture',
      ),
    ).toHaveLength(0);
    expect(rig.scrollTo).not.toHaveBeenCalled();
  },
);

it('preserves scrolling for ordinary screens', async () => {
  await act(async () => {
    renderer = create(
      React.createElement(Screen, { title: 'Your library', children: 'Library content' }),
    );
  });
  expect(renderer!.root.findAllByType('scroll')).toHaveLength(1);
  expect(text()).toContain('Your library');
});

it.each([false, true])(
  'opens the full current face in a separate reader and returns to that face (revealed=%s)',
  async (revealed) => {
    await mount();
    if (revealed) await flip();
    rig.revealHaptic.mockClear();
    await press('Read in full');
    expect(readingText().children.join('')).toBe(revealed ? first.back : first.front);
    const question = reader().findAllByProps({ testID: 'review-reader-question' });
    expect(question.length > 0).toBe(revealed);
    if (revealed) expect(question[0]!.findByType('text').children.join('')).toBe(first.front);
    expect(renderer!.root.findAllByType('scroll')).toHaveLength(1);
    expect(cardView().props.disabled).toBe(true);
    expect(controls().every((node) => node.props.disabled)).toBe(true);
    await swipe(140);
    await rate(true);
    await flip();
    expect(rig.rate).not.toHaveBeenCalled();
    expect(rig.haptic).not.toHaveBeenCalled();
    expect(rig.revealHaptic).not.toHaveBeenCalled();
    expect(feedback()).toHaveLength(0);
    await closeReader();
    expect(renderer!.root.findAllByType('modal')).toHaveLength(0);
    expect(renderer!.root.findByType('status-bar').props.barStyle).toBe('light-content');
    expect(renderer!.root.findAllByType('scroll')).toHaveLength(0);
    expect(cardView().props.disabled).toBe(false);
    expect(cardView().props.accessibilityLabel).toContain(revealed ? first.back : first.front);
    await swipe(-140);
    expect(rig.rate).toHaveBeenCalledExactlyOnceWith(first.id, 'again', 0);
    expect(text()).toContain(second.front);
  },
);

it('keeps long answers and context readable without adding a scroll view to the swipe surface', async () => {
  const back = 'A long answer with all of its original details. '.repeat(80);
  const explanation = 'The wider context remains available in full. '.repeat(80);
  rig.data = { ...rig.data!, cards: [{ ...first, back, explanation }, second] };
  await mount();
  await flip();
  expect(cardView().props.accessibilityLabel).toBe('Answer: ' + back);
  expect(renderer!.root.findAllByType('scroll')).toHaveLength(0);
  await press('Read in full');
  expect(readingText().children.join('')).toBe(back);
  expect(readingText().props.numberOfLines).toBeUndefined();
  await closeReader();
  await press('More context');
  expect(readingText().children.join('')).toBe(explanation);
  expect(readingText().props.numberOfLines).toBeUndefined();
  await act(async () => reader().props.onRequestClose());
  expect(renderer!.root.findAllByType('scroll')).toHaveLength(0);
  expect(cardView().props.accessibilityLabel).toBe('Answer: ' + back);
  expect(rig.rate).not.toHaveBeenCalled();
});

it.each([
  { action: 'Read in full', revealed: false },
  { action: 'Read in full', revealed: true },
  { action: 'Hint', revealed: false },
  { action: 'More context', revealed: true },
])(
  'leaves $action (revealed=$revealed) to manage the same card without rating it',
  async ({ action, revealed }) => {
    rig.data = { ...rig.data!, cards: [{ ...first, explanation: 'The wider context.' }, second] };
    await mount();
    if (revealed) await flip();
    await press(action);
    const manage = button(/^Edit or delete card\. This leaves/).props.onPress;
    await act(async () => {
      manage();
      manage();
    });
    expect(rig.replace).toHaveBeenCalledExactlyOnceWith({
      pathname: '/cards/[id]',
      params: { id: first.id },
    });
    expect(renderer!.root.findAllByType('modal')).toHaveLength(0);
    expect(rig.setActiveHaptic).toHaveBeenLastCalledWith(false);
    expect(cardView().props.disabled).toBe(true);
    // Navigation can take a frame: callbacks from the departing review must stay inert.
    await swipe(50);
    await rate(true);
    await flip();
    expect(rig.rate).not.toHaveBeenCalled();
    expect(rig.haptic).not.toHaveBeenCalled();
    expect(feedback()).toHaveLength(0);
  },
);

it('offers card options in a menu that is off while something is open, and leaves only through edit', async () => {
  await mount();
  const menu = () => renderer!.root.findByType('menu').props;
  expect(menu().disabled).toBe(false);
  await press('Show a hint');
  expect(rig.revealHaptic).toHaveBeenCalledOnce();
  expect(readingText().children.join('')).toBe(first.hint);
  expect(menu().disabled).toBe(true);
  await closeReader();
  expect(rig.rate).not.toHaveBeenCalled();
  await press('Edit or delete card');
  expect(rig.replace).toHaveBeenCalledExactlyOnceWith({
    pathname: '/cards/[id]',
    params: { id: first.id },
  });
});

it('opens hints outside the swipe surface without flipping or saving the card', async () => {
  await mount();
  await press('Hint');
  expect(rig.revealHaptic).toHaveBeenCalledExactlyOnceWith();
  expect(rig.haptic).not.toHaveBeenCalled();
  expect(readingText().children.join('')).toBe(first.hint);
  const readerContent = reader()
    .findAllByType('text')
    .flatMap((node) => node.children)
    .join(' ');
  expect(readerContent).toContain(first.front);
  expect(readerContent).not.toContain(first.back);
  expect(renderer!.root.findAllByType('scroll')).toHaveLength(1);
  await closeReader();
  expect(renderer!.root.findAllByType('scroll')).toHaveLength(0);
  expect(cardView().props.accessibilityLabel).toBe('Question: ' + first.front);
  expect(rig.rate).not.toHaveBeenCalled();
  expect(rig.revealHaptic).toHaveBeenCalledTimes(1);
  await swipe(140);
  expect(renderer!.root.findAllByType('modal')).toHaveLength(0);
  expect(text()).toContain(second.front);
});

it('tapping to reveal ticks once while flipping back stays silent without rating or advancing', async () => {
  await mount();
  expect(text()).toContain(first.front);
  expect(text()).not.toContain(first.back);
  expect(actions()).toEqual(['Show answer', 'Hint']);
  await flip();
  expect(rig.revealHaptic).toHaveBeenCalledExactlyOnceWith();
  // The question stays in view above its answer.
  expect(text()).toContain(first.back);
  expect(text()).toContain(first.front);
  expect(actions()).toEqual(['Not sure', 'I remember']);
  expect(text()).toContain('3 days');
  expect(text()).toContain('7 days');
  await flip();
  expect(text()).toContain(first.front);
  expect(text()).not.toContain(first.back);
  expect(rig.mutate).not.toHaveBeenCalled();
  expect(rig.haptic).not.toHaveBeenCalled();
  expect(rig.revealHaptic).toHaveBeenCalledTimes(1);
  expect(feedback()).toHaveLength(0);
});

it.each([
  { dx: 140, rating: 'good', remembered: true, cue: 'Remembered' },
  { dx: -140, rating: 'again', remembered: false, cue: 'Review later' },
] as const)(
  'a swipe of $dx saves $rating once, confirms the outcome and shows the next question',
  async ({ dx, rating, remembered, cue }) => {
    await mount();
    vi.setSystemTime(new Date(Date.parse(timestamp) + 5000));
    await swipe(dx);
    expect(rig.rate).toHaveBeenCalledExactlyOnceWith(first.id, rating, 5000);
    expect(text()).toContain(second.front);
    expect(text()).not.toContain(first.back);
    expect(text()).not.toContain(second.back);
    expect(renderer!.root.findAllByType('scroll')).toHaveLength(0);
    expect(rig.haptic).toHaveBeenCalledExactlyOnceWith(remembered);
    expect(feedback()).toHaveLength(1);
    expect(text()).toContain(cue);
    await elapse(700);
    expect(feedback()).toHaveLength(0);
    expect(text()).toContain(second.front);
  },
);

it('can swipe from the answer side and resets the next card to its question', async () => {
  await mount();
  await flip();
  await swipe(-150);
  expect(rig.rate).toHaveBeenCalledExactlyOnceWith(first.id, 'again', 0);
  expect(text()).toContain(second.front);
  expect(text()).not.toContain(second.back);
});

it.each([
  { dx: 50, vx: 0, rating: 'good', remembered: true },
  { dx: -50, vx: 0, rating: 'again', remembered: false },
  { dx: 26, vx: 0.8, rating: 'good', remembered: true },
  { dx: -26, vx: -0.8, rating: 'again', remembered: false },
] as const)(
  'a short thumb swipe of $dx with velocity $vx saves once and advances',
  async ({ dx, vx, rating, remembered }) => {
    await mount();
    await swipe(dx, 2, vx);
    expect(rig.rate).toHaveBeenCalledExactlyOnceWith(first.id, rating, 0);
    expect(rig.haptic).toHaveBeenCalledExactlyOnceWith(remembered);
    expect(text()).toContain(second.front);
    expect(text()).not.toContain(first.back);
    expect(rig.revealHaptic).not.toHaveBeenCalled();
  },
);

it('small, vertical and cancelled drags never save or flip', async () => {
  await mount();
  const gesture = gestureView();
  expect(
    gesture.props.onMoveShouldSetPanResponder(null, { dx: 40, dy: 0, numberActiveTouches: 1 }),
  ).toBe(true);
  expect(
    gesture.props.onMoveShouldSetPanResponder(null, { dx: 10, dy: 80, numberActiveTouches: 1 }),
  ).toBe(false);
  await swipe(20);
  await swipe(120, 180);
  await act(async () => {
    gestureView().props.onPanResponderGrant();
    gestureView().props.onPanResponderTerminate();
    cardView().props.onPress();
  });
  expect(rig.rate).not.toHaveBeenCalled();
  expect(rig.haptic).not.toHaveBeenCalled();
  expect(rig.revealHaptic).not.toHaveBeenCalled();
  expect(feedback()).toHaveLength(0);
  expect(text()).toContain(first.front);
  expect(text()).not.toContain(first.back);
});

it.each([
  { direction: 'vertical', dx: 2, dy: 80, numberActiveTouches: 1 },
  { direction: 'diagonal', dx: 70, dy: 70, numberActiveTouches: 1 },
  { direction: 'multiple fingers', dx: 2, dy: 2, numberActiveTouches: 2 },
])(
  'rejects $direction movement without allowing its release to flip the card',
  async ({ direction: _direction, ...movement }) => {
    await mount();
    await act(async () => {
      cardView().props.onPressIn();
      expect(gestureView().props.onMoveShouldSetPanResponderCapture(null, movement)).toBe(false);
      expect(gestureView().props.onMoveShouldSetPanResponder(null, movement)).toBe(false);
      // With no enclosing ScrollView, a rejected drag may still reach Pressable's release.
      cardView().props.onPress();
    });
    expect(text()).toContain(first.front);
    expect(text()).not.toContain(first.back);
    expect(rig.rate).not.toHaveBeenCalled();
    expect(rig.haptic).not.toHaveBeenCalled();
    expect(rig.revealHaptic).not.toHaveBeenCalled();
    expect(feedback()).toHaveLength(0);
    await act(async () => {
      cardView().props.onPressIn();
      cardView().props.onPress();
    });
    expect(text()).toContain(first.back);
    expect(rig.rate).not.toHaveBeenCalled();
    expect(rig.haptic).not.toHaveBeenCalled();
    expect(rig.revealHaptic).toHaveBeenCalledExactlyOnceWith();
  },
);

it('blocks duplicate swipes, button presses and flips while saving', async () => {
  let finish!: () => void;
  rig.rate.mockImplementationOnce(
    () =>
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
  );
  await mount();
  await flip();
  rig.cancelHaptic.mockClear();
  rig.revealHaptic.mockClear();
  await press('I remember');
  expect(rig.cancelHaptic).toHaveBeenCalledExactlyOnceWith();
  expect(rig.rate).toHaveBeenCalledTimes(1);
  expect(rig.haptic).not.toHaveBeenCalled();
  expect(rig.revealHaptic).not.toHaveBeenCalled();
  expect(feedback()).toHaveLength(0);
  expect(controls().every((node) => node.props.disabled)).toBe(true);
  await press('Not sure');
  await swipe(-160);
  await flip();
  await press('Read in full');
  expect(renderer!.root.findByType('menu').props.disabled).toBe(true);
  expect(rig.rate).toHaveBeenCalledTimes(1);
  expect(rig.cancelHaptic).toHaveBeenCalledTimes(1);
  expect(rig.haptic).not.toHaveBeenCalled();
  expect(rig.revealHaptic).not.toHaveBeenCalled();
  expect(feedback()).toHaveLength(0);
  expect(text()).toContain(first.back);
  expect(text()).not.toContain(second.front);
  expect(renderer!.root.findAllByType('modal')).toHaveLength(0);
  expect(text()).not.toContain('Saving your review');
  await act(async () => finish());
  expect(text()).toContain(second.front);
  expect(rig.haptic).toHaveBeenCalledExactlyOnceWith(true);
  expect(text()).toContain('Remembered');
  expect(controls().every((node) => !node.props.disabled)).toBe(true);
});

it('reading full text and context stay silent, and an open hint cannot replay its reveal tick', async () => {
  rig.data = { ...rig.data!, cards: [{ ...first, explanation: 'The wider context.' }, second] };
  await mount();
  await press('Read in full');
  expect(rig.revealHaptic).not.toHaveBeenCalled();
  expect(rig.cancelHaptic).toHaveBeenCalledExactlyOnceWith();
  await closeReader();
  await press('Hint');
  expect(rig.revealHaptic).toHaveBeenCalledExactlyOnceWith();
  await press('Hint');
  await flip();
  expect(rig.revealHaptic).toHaveBeenCalledTimes(1);
  expect(readingText().children.join('')).toBe(first.hint);
  await closeReader();
  await flip();
  expect(rig.revealHaptic).toHaveBeenCalledTimes(2);
  await press('More context');
  expect(readingText().children.join('')).toBe('The wider context.');
  await closeReader();
  expect(rig.revealHaptic).toHaveBeenCalledTimes(2);
  expect(rig.haptic).not.toHaveBeenCalled();
  expect(rig.rate).not.toHaveBeenCalled();
});

it('disables feedback when backgrounded or blurred, resumes only when focused, and cleans up on unmount', async () => {
  await mount();
  expect(rig.setActiveHaptic).toHaveBeenLastCalledWith(true);
  await act(async () => rig.appStateChange!('background'));
  expect(rig.setActiveHaptic).toHaveBeenLastCalledWith(false);
  await act(async () => rig.appStateChange!('active'));
  expect(rig.setActiveHaptic).toHaveBeenLastCalledWith(true);
  await act(async () => rig.blur!());
  expect(rig.setActiveHaptic).toHaveBeenLastCalledWith(false);
  await act(async () => {
    rig.appStateChange!('background');
    rig.appStateChange!('active');
  });
  expect(rig.setActiveHaptic).toHaveBeenLastCalledWith(false);
  await act(async () => {
    rig.focusEffect!();
  });
  expect(rig.setActiveHaptic).toHaveBeenLastCalledWith(true);
  await act(async () => renderer!.unmount());
  renderer = null;
  expect(rig.setActiveHaptic).toHaveBeenLastCalledWith(false);
  expect(rig.removeAppStateListener).toHaveBeenCalledExactlyOnceWith();
});

it('keeps feedback disabled when the session first mounts in the background', async () => {
  rig.appState = 'background';
  await mount();
  expect(rig.setActiveHaptic).toHaveBeenLastCalledWith(false);
  await act(async () => rig.appStateChange!('active'));
  expect(rig.setActiveHaptic).toHaveBeenLastCalledWith(true);
  expect(rig.haptic).not.toHaveBeenCalled();
  expect(rig.revealHaptic).not.toHaveBeenCalled();
});

it.each(['start', 'move'])(
  'does not record a response if another finger joins during %s',
  async (phase) => {
    await mount();
    const gesture = gestureView();
    await act(async () => {
      gesture.props.onPanResponderGrant();
      gesture.props[phase === 'start' ? 'onPanResponderStart' : 'onPanResponderMove'](null, {
        dx: 120,
        dy: 0,
        vx: 0,
        numberActiveTouches: 2,
      });
      gesture.props.onPanResponderRelease(null, { dx: 140, dy: 0, vx: 0 });
    });
    expect(rig.rate).not.toHaveBeenCalled();
    expect(rig.haptic).not.toHaveBeenCalled();
    expect(rig.revealHaptic).not.toHaveBeenCalled();
    expect(feedback()).toHaveLength(0);
    expect(text()).toContain(first.front);
  },
);

it('a failed save preserves the current face and allows a retry', async () => {
  rig.rate.mockRejectedValueOnce(new Error('Storage is full'));
  await mount();
  await flip();
  await swipe(140);
  expect(rig.alert).toHaveBeenCalledWith('Could not finish', 'Storage is full');
  expect(text()).toContain(first.back);
  expect(text()).not.toContain(second.front);
  expect(rig.haptic).not.toHaveBeenCalled();
  expect(feedback()).toHaveLength(0);
  expect(controls().every((node) => !node.props.disabled)).toBe(true);
  await rate(true);
  expect(rig.rate).toHaveBeenCalledTimes(2);
  expect(text()).toContain(second.front);
  expect(rig.haptic).toHaveBeenCalledExactlyOnceWith(true);
  expect(text()).toContain('Remembered');
});

it.each([
  { dx: 140, remembered: true, cue: 'Remembered' },
  { dx: -140, remembered: false, cue: 'Review later' },
])(
  'keeps the last card’s $cue cue visible on session completion',
  async ({ dx, remembered, cue }) => {
    rig.data = { ...rig.data!, cards: [first] };
    await mount();
    await swipe(dx);
    expect(text()).toContain('Session complete');
    expect(text()).not.toContain(first.front);
    expect(feedback()).toHaveLength(1);
    expect(text()).toContain(cue);
    expect(rig.haptic).toHaveBeenCalledExactlyOnceWith(remembered);
    await elapse(300);
    expect(text()).toContain(cue);
    await elapse(400);
    expect(feedback()).toHaveLength(0);
    expect(text()).toContain('Session complete');
  },
);

it('replaces rapid feedback and gives the latest outcome its own display time', async () => {
  await mount();
  await swipe(140);
  await elapse(300);
  await swipe(-140);
  expect(text()).toContain('Session complete');
  expect(text()).toContain('Review later');
  expect(text()).not.toContain('Remembered');
  expect(feedback()).toHaveLength(1);
  expect(rig.haptic.mock.calls).toEqual([[true], [false]]);
  // The first answer's timeout must not clear the newer answer's cue.
  await elapse(300);
  expect(text()).toContain('Review later');
  await elapse(400);
  expect(feedback()).toHaveLength(0);
});

it.each([true, false])(
  'keeps the cue outside the layout and honors reduce motion=%s',
  async (reduceMotion) => {
    rig.reduceMotion = reduceMotion;
    await mount();
    await swipe(140);
    const badge = feedback()[0]!;
    expect(badge.props.pointerEvents).toBe('none');
    expect(Object.assign({}, ...badge.props.style)).toMatchObject({ position: 'absolute' });
    if (reduceMotion) {
      expect(rig.timing).not.toHaveBeenCalled();
    } else {
      expect(rig.timing).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ toValue: 0, delay: 360 }),
      );
    }
    expect(text()).toContain(second.front);
  },
);

it('has the next card live while the rated one is still flying off', async () => {
  rig.reduceMotion = false;
  await mount();
  await swipe(140);
  expect(rig.rate).toHaveBeenCalledExactlyOnceWith(first.id, 'good', 0);
  const [outgoing, current] = renderer!.root.findAllByType(ReviewCard);
  expect(outgoing!.props).toMatchObject({ card: { id: first.id }, departing: 'remembered' });
  expect(outgoing!.findAllByType('view')[0]!.props).toMatchObject({
    pointerEvents: 'none',
    accessibilityElementsHidden: true,
  });
  // No timer has run: the next response is accepted straight away.
  expect(current!.props).toMatchObject({ card: { id: second.id }, disabled: false });
  await act(async () => {
    current!.props.onAnswer(false);
  });
  expect(rig.rate).toHaveBeenLastCalledWith(second.id, 'again', 0);
  expect(text()).toContain('Session complete');
});

it('brings a card back when its save fails after it started to leave', async () => {
  rig.reduceMotion = false;
  const spring = vi.spyOn(Animated, 'spring');
  rig.rate.mockRejectedValueOnce(new Error('Storage is full'));
  await mount();
  await swipe(140);
  expect(rig.timing).toHaveBeenCalledWith(
    expect.anything(),
    expect.objectContaining({ duration: 210 }),
  );
  expect(spring).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ toValue: 0 }));
  expect(renderer!.root.findAllByType(ReviewCard)).toHaveLength(1);
  expect(text()).toContain(first.front);
});

it('closes a session with its totals, its decks and when the cards return', async () => {
  rig.mutate.mockImplementation(async (work) => {
    await work({ rateCard: rig.rate } as unknown as Repository);
    const id = rig.rate.mock.calls.at(-1)![0];
    rig.data = {
      ...rig.data!,
      cards: rig.data!.cards.map((item) => (item.id === id ? tomorrow(item) : item)),
    };
  });
  await mount();
  await swipe(140);
  await swipe(-140);
  const labels = renderer!.root.findAllByType('view').map((node) => node.props.accessibilityLabel);
  expect(labels).toEqual(expect.arrayContaining(['1 remembered', '1 not sure']));
  expect(renderer!.root.findByType(LandingShelf).props.decks).toMatchObject([
    { deck: { id: deck.id } },
  ]);
  expect(
    renderer!.root
      .findAllByType('view')
      .some((node) => /, 2 cards back$/.test(node.props.accessibilityLabel ?? '')),
  ).toBe(true);
  // A second tap meant for the last card finds nothing to press here.
  expect(find('Back to deck')).toBeUndefined();
  await elapse(EXIT_DELAY - 1);
  expect(find('Back to deck')).toBeUndefined();
  await elapse(1);
  await press('Back to deck');
  expect(router.dismissTo).toHaveBeenCalledExactlyOnceWith({
    pathname: '/decks/[id]',
    params: { id: deck.id },
  });
});

it('cleans up feedback when leaving a session instead of showing it in the next one', async () => {
  await mount();
  await swipe(140);
  expect(feedback()).toHaveLength(1);
  rig.params = { ...rig.params, practice: 'true' };
  await act(async () => renderer!.update(React.createElement(ReviewScreen)));
  expect(text()).toContain('Free practice');
  expect(feedback()).toHaveLength(0);
  await elapse(1000);
  expect(rig.haptic).toHaveBeenCalledTimes(1);
  expect(text()).toContain(first.front);
});

it('does not vibrate for an old session when its save finishes after leaving', async () => {
  let finish!: () => void;
  rig.rate.mockImplementationOnce(
    () =>
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
  );
  await mount();
  await swipe(140);
  expect(rig.rate).toHaveBeenCalledTimes(1);
  rig.params = { ...rig.params, practice: 'true' };
  await act(async () => renderer!.update(React.createElement(ReviewScreen)));
  await act(async () => finish());
  expect(rig.haptic).not.toHaveBeenCalled();
  expect(feedback()).toHaveLength(0);
  expect(text()).toContain('Free practice');
  expect(text()).toContain(first.front);
});

it('practice records the same ratings as daily review without repeating missed cards', async () => {
  rig.params.practice = 'true';
  await mount();
  await swipe(-150);
  expect(text()).toContain(second.front);
  expect(rig.rate).toHaveBeenCalledExactlyOnceWith(first.id, 'again', 0);
  await rate(true);
  expect(text()).toContain('Practice complete');
  expect(rig.rate).toHaveBeenCalledTimes(2);
  expect(rig.rate).toHaveBeenLastCalledWith(second.id, 'good', 0);
});

it('missing the only practice card completes the session instead of immediately repeating it', async () => {
  rig.params.practice = 'true';
  rig.data = { ...rig.data!, cards: [first] };
  await mount();
  await press('Hint');
  await closeReader();
  await flip();
  await swipe(-150);
  expect(text()).toContain('Practice complete');
  expect(text()).not.toContain(first.front);
  expect(text()).not.toContain(first.back);
  expect(text()).not.toContain(first.hint);
  expect(rig.rate).toHaveBeenCalledExactlyOnceWith(first.id, 'again', 0);
});

it('keeps the flipped face, session queue and position through library synchronization', async () => {
  await mount();
  await flip();
  const before = text();
  rig.data = {
    ...structuredClone(rig.data!),
    pending: 1,
    cards: [
      ...structuredClone(rig.data!.cards),
      card('e0000000-0000-4000-8000-000000000000', 'New question', 'New answer'),
    ],
  };
  for (const state of ['syncing', 'idle'] as const) {
    rig.syncState = state;
    await act(async () => renderer!.update(React.createElement(ReviewScreen)));
    expect(text()).toBe(before);
    expect(text()).toContain(first.back);
  }
  expect(rig.rate).not.toHaveBeenCalled();
});

it.each([false, true])(
  'shuffles a general session once and preserves its queue through synchronization (practice=%s)',
  async (practice) => {
    const random = vi.spyOn(Math, 'random').mockReturnValue(0);
    rig.params = practice ? { practice: 'true' } : {};
    const otherDeck = { ...deck, id: 'e0000000-0000-4000-8000-000000000000', name: 'History' };
    const third = {
      ...card(
        'f0000000-0000-4000-8000-000000000000',
        'Who painted the Mona Lisa?',
        'Leonardo da Vinci.',
      ),
      deckId: otherDeck.id,
    };
    const source = [first, second, third];
    rig.data = { ...rig.data!, decks: [deck, otherDeck], cards: source };
    await mount();
    expect(text()).toContain(second.front);
    expect(source.map((item) => item.id)).toEqual([first.id, second.id, third.id]);
    expect(random).toHaveBeenCalledTimes(2);

    await rate(true);
    expect(text()).toContain(third.front);
    await flip();
    rig.data = {
      ...structuredClone(rig.data!),
      cards: [
        third,
        second,
        first,
        card('a1111111-0000-4000-8000-000000000000', 'New question', 'New answer'),
      ],
    };
    for (const state of ['syncing', 'idle'] as const) {
      rig.syncState = state;
      await act(async () => renderer!.update(React.createElement(ReviewScreen)));
      expect(text()).toContain(third.back);
      expect(random).toHaveBeenCalledTimes(2);
    }
    await rate(true);
    expect(text()).toContain(first.front);
    await rate(true);
    expect(text()).toContain(practice ? 'Practice complete' : 'Session complete');
    expect(rig.rate.mock.calls.map(([id]) => id)).toEqual([second.id, third.id, first.id]);
  },
);

it.each([false, true])('retains deck session order (practice=%s)', async (practice) => {
  const random = vi.spyOn(Math, 'random').mockReturnValue(0);
  rig.params = { deckId: deck.id, practice: String(practice) };
  await mount();
  expect(text()).toContain(first.front);
  await rate(true);
  expect(text()).toContain(second.front);
  await rate(true);
  expect(rig.rate.mock.calls.map(([id]) => id)).toEqual([first.id, second.id]);
  expect(random).not.toHaveBeenCalled();
});

it.each(['cardId', 'id'] as const)(
  'reviews only the explicitly selected %s card',
  async (param) => {
    const random = vi.spyOn(Math, 'random').mockReturnValue(0);
    rig.params = { [param]: second.id.toUpperCase() };
    await mount();
    expect(text()).toContain(second.front);
    expect(text()).not.toContain(first.front);
    await rate(true);
    expect(text()).toContain('Session complete');
    expect(rig.rate).toHaveBeenCalledExactlyOnceWith(second.id, 'good', 0);
    expect(random).not.toHaveBeenCalled();
  },
);

it('opens a future-due widget card as free practice and shows its scheduled review date', async () => {
  const random = vi.spyOn(Math, 'random').mockReturnValue(0);
  const future = new Date(Date.now() + 7 * 86_400_000).toISOString();
  rig.data = {
    ...rig.data!,
    cards: [first, second].map((item) => ({
      ...item,
      schedule: { ...item.schedule, dueAt: future },
    })),
  };
  // This is the route supplied by cognitioncurator://review/<card-id>.
  rig.params = { id: second.id };
  await mount();
  expect(text()).toContain('Free practice');
  expect(text()).toContain('Next scheduled review ' + new Date(future).toLocaleDateString());
  expect(text()).toContain(second.front);
  expect(text()).not.toContain(first.front);
  expect(text()).not.toContain('All caught up');
  await flip();
  expect(text()).toContain(second.back);
  await rate(true);
  expect(rig.rate).toHaveBeenCalledExactlyOnceWith(second.id, 'good', 0);
  expect(text()).toContain('Practice complete');
  expect(random).not.toHaveBeenCalled();
});

it('saving never inserts sync or storage-status banners into the next card or completion', async () => {
  rig.mutate.mockImplementation(async (work) => {
    await work({ rateCard: rig.rate } as unknown as Repository);
    rig.data = { ...rig.data!, pending: rig.data!.pending + 1 };
  });
  await mount();
  await rate(true);
  expect(text()).toContain(second.front);
  expect(text()).not.toContain('changes saved on this device');
  rig.syncState = 'syncing';
  await act(async () => renderer!.update(React.createElement(ReviewScreen)));
  expect(text()).not.toContain('Synchronizing your library');
  await rate(true);
  expect(text()).toContain('Session complete');
  expect(text()).not.toContain('changes saved on this device');
  expect(rig.rate).toHaveBeenCalledTimes(2);
});

it('accessible card actions use the same scheduling path as swipes', async () => {
  await mount();
  await act(async () =>
    cardView().props.onAccessibilityAction({ nativeEvent: { actionName: 'remembered' } }),
  );
  expect(rig.rate).toHaveBeenCalledExactlyOnceWith(first.id, 'good', 0);
  expect(rig.haptic).toHaveBeenCalledExactlyOnceWith(true);
  expect(text()).toContain('Remembered');
  await act(async () =>
    cardView().props.onAccessibilityAction({ nativeEvent: { actionName: 'missed' } }),
  );
  expect(rig.rate).toHaveBeenLastCalledWith(second.id, 'again', 0);
  expect(rig.haptic.mock.calls).toEqual([[true], [false]]);
  expect(text()).toContain('Review later');
  expect(text()).toContain('Session complete');
});

it('says when the library is offline or needs attention, and stays quiet about ordinary syncing', async () => {
  rig.syncState = 'offline';
  rig.data = { ...rig.data!, pending: 1 };
  await mount();
  expect(text()).toContain('Offline');
  rig.syncState = 'syncing';
  await act(async () => renderer!.update(React.createElement(SyncNotice)));
  expect(text()).toBe('');
  rig.data = { ...rig.data!, issues: [{}] as LocalSnapshot['issues'] };
  await act(async () => renderer!.update(React.createElement(SyncNotice)));
  await press('1 changes need attention');
  expect(router.navigate).toHaveBeenCalledWith('/profile/issues');
});

it('switching review mode starts a fresh session while a normal rerender does not', async () => {
  await mount();
  await flip();
  rig.params = { ...rig.params, practice: 'true' };
  await act(async () => renderer!.update(React.createElement(ReviewScreen)));
  expect(text()).toContain('Free practice');
  expect(text()).toContain(first.front);
  expect(text()).not.toContain(first.back);
  expect(rig.rate).not.toHaveBeenCalled();
});

async function refreshReview() {
  await act(async () => renderer!.update(React.createElement(ReviewScreen)));
}
function tomorrow(item: Card): Card {
  return {
    ...item,
    schedule: { ...item.schedule, dueAt: new Date(Date.now() + 7 * 86_400_000).toISOString() },
  };
}
function progress() {
  return renderer!.root.findAllByProps({ accessibilityRole: 'progressbar' })[0]!.props
    .accessibilityValue;
}

it.each(['question', 'answer', 'reader'])(
  'skips a current card reviewed elsewhere while viewing its %s, without counting a response',
  async (surface) => {
    await mount();
    await flip();
    const staleAnswer = button('I remember').props.onPress;
    if (surface === 'question') await flip();
    if (surface === 'reader') await press('Read in full');
    rig.data = { ...rig.data!, cards: [tomorrow(first), second] };
    await refreshReview();
    expect(text()).toContain(second.front);
    expect(text()).not.toContain(first.front);
    expect(text()).not.toContain(second.back);
    expect(renderer!.root.findAllByType('modal')).toHaveLength(0);
    expect(progress()).toEqual({ min: 0, max: 1, now: 0 });
    await act(async () => staleAnswer());
    expect(rig.rate).not.toHaveBeenCalled();
    await rate(true);
    expect(rig.rate).toHaveBeenCalledExactlyOnceWith(second.id, 'good', 0);
    const completion = renderer!.root.findByType(SessionComplete);
    expect(completion.props.summary).toMatchObject({ remembered: 1, unsure: 0 });
    expect(completion.findAllByType('text').some((node) => node.children.join('') === '1')).toBe(
      true,
    );
  },
);

it.each(['deleted card', 'paused deck', 'deleted deck'])(
  'skips a %s during an open reader and continues with an eligible deck',
  async (change) => {
    const otherDeck = { ...deck, id: 'e0000000-0000-4000-8000-000000000000', name: 'Other deck' };
    const otherCard = { ...second, deckId: otherDeck.id };
    rig.params = {};
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    rig.data = { ...rig.data!, decks: [deck, otherDeck], cards: [first, otherCard] };
    await mount();
    await press('Read in full');
    rig.data = {
      ...rig.data!,
      cards: change === 'deleted card' ? [otherCard] : [first, otherCard],
      decks:
        change === 'deleted deck'
          ? [otherDeck]
          : [{ ...deck, isSilenced: change === 'paused deck' }, otherDeck],
    };
    await refreshReview();
    expect(text()).toContain(otherCard.front);
    expect(text()).not.toContain(first.front);
    expect(renderer!.root.findAllByType('modal')).toHaveLength(0);
    expect(progress()).toEqual({ min: 0, max: 1, now: 0 });
    expect(rig.rate).not.toHaveBeenCalled();
  },
);

it('removes a remotely reviewed queued card without adding newly due cards or reshuffling', async () => {
  const random = vi.spyOn(Math, 'random').mockReturnValue(0);
  const third = card('e0000000-0000-4000-8000-000000000000', 'Third question', 'Third answer');
  const added = card('f0000000-0000-4000-8000-000000000000', 'New question', 'New answer');
  rig.params = {};
  rig.data = { ...rig.data!, cards: [first, second, third] };
  await mount();
  // The original shuffle is second, third, first.
  expect(text()).toContain(second.front);
  await flip();
  rig.data = { ...rig.data!, cards: [first, second, tomorrow(third), added] };
  await refreshReview();
  expect(text()).toContain(second.back);
  expect(progress()).toEqual({ min: 0, max: 2, now: 0 });
  expect(random).toHaveBeenCalledTimes(2);
  await rate(true);
  expect(text()).toContain(first.front);
  expect(progress()).toEqual({ min: 0, max: 2, now: 1 });
  // An excluded card must not return to this session if a later snapshot revives it.
  rig.data = { ...rig.data!, cards: [first, second, third, added] };
  await refreshReview();
  await rate(true);
  expect(text()).toContain('Session complete');
  expect(rig.rate.mock.calls.map(([id]) => id)).toEqual([second.id, first.id]);
  expect(
    renderer!.root
      .findByType(SessionComplete)
      .findAllByType('text')
      .some((node) => node.children.join('') === '2'),
  ).toBe(true);
});

it('finishes with zero responses when sync makes every queued card not due', async () => {
  await mount();
  rig.data = { ...rig.data!, cards: [tomorrow(first), tomorrow(second)] };
  await refreshReview();
  expect(text()).toContain('Session complete. All caught up');
  // Nothing was tapped to get here, so the way out is there at once.
  expect(button('Back to deck')).toBeDefined();
  expect(rig.rate).not.toHaveBeenCalled();
});

it.each([false, true])(
  'consumes its own saved snapshot exactly once before the save promise resolves (specific=%s)',
  async (specific) => {
    if (specific) rig.params = { id: first.id };
    let finish!: () => void;
    rig.mutate.mockImplementation(async (work) => {
      await work({ rateCard: rig.rate } as unknown as Repository);
      rig.data = { ...rig.data!, cards: [tomorrow(first), second] };
      await new Promise<void>((resolve) => {
        finish = resolve;
      });
    });
    await mount();
    await rate(true);
    await refreshReview();
    expect(text()).toContain(first.front);
    expect(text()).toContain('Daily review');
    expect(text()).not.toContain('Free practice');
    expect(rig.rate).toHaveBeenCalledExactlyOnceWith(first.id, 'good', 0);
    expect(rig.haptic).not.toHaveBeenCalled();
    await act(async () => finish());
    if (specific) {
      expect(text()).toContain('Session complete');
      expect(text()).not.toContain('Practice complete');
    } else {
      expect(text()).toContain(second.front);
      expect(progress()).toEqual({ min: 0, max: 2, now: 1 });
      rig.mutate.mockImplementation(async (work) =>
        work({ rateCard: rig.rate } as unknown as Repository),
      );
      await rate(true);
      expect(rig.rate.mock.calls.map(([id]) => id)).toEqual([first.id, second.id]);
      expect(text()).toContain('Session complete');
    }
  },
);

it('opens a specific paused-deck card as practice and retains practice guidance for all-card sessions', async () => {
  rig.params = { id: first.id };
  rig.data = { ...rig.data!, decks: [{ ...deck, isSilenced: true }] };
  await mount();
  expect(text()).toContain('Free practice');
  expect(text()).toContain('Practice includes cards that are not due yet.');
  await rate(true);
  expect(text()).toContain('Practice complete');
  expect(rig.rate).toHaveBeenCalledExactlyOnceWith(first.id, 'good', 0);
});
