import React from 'react';

/**
 * Stand-ins for native views, which cannot run under react-test-renderer. They
 * keep what the app passes in, so tests press, type and read as a person would.
 */
type Props = Record<string, any>;
const h = React.createElement;
const host =
  (name: string) =>
  ({ children, ...props }: Props) =>
    h(name, props, children);
const inside = ({ children }: Props) => h(React.Fragment, null, children);

/** What the colour tokens and the status bar ask `react-native` for. */
export const appearance = {
  Platform: { OS: 'ios' },
  PlatformColor: (name: string) => name,
  DynamicColorIOS: ({ light }: Props) => light,
  useColorScheme: () => 'light',
  StyleSheet: { create: <T>(styles: T) => styles },
};

/** Bar buttons and menu items, by the name VoiceOver gives them. */
const barActions = (actions: Props[] = []) =>
  actions.flatMap((action) =>
    action.menu
      ? action.menu.flatMap((group: Props) =>
          group.items.map((item: Props) => h('button', { key: item.title, ...item })),
        )
      : [
          h('button', {
            key: action.label,
            title: action.label,
            disabled: action.disabled,
            onPress: action.onPress,
          }),
        ],
  );

/** Replaces `Screen` from src/ui. */
export function Screen({ children, left, right, avatar, art, footer, search, ...props }: Props) {
  return h(
    'screen',
    props,
    ...barActions(left),
    avatar,
    ...barActions(right),
    search && h('search', search),
    art,
    children,
    footer && h('footer', {}, footer),
  );
}

/** Replaces src/form, the SwiftUI form pages. */
export const form = {
  FormScreen: ({ children, left, right, refresh, ...props }: Props) =>
    h('screen', { ...props, refresh }, ...barActions(left), ...barActions(right), children),
  Section: ({ title, footer, children }: Props) =>
    h('section', {}, title && h('text', {}, title), children, footer && h('text', {}, footer)),
  Note: ({ children }: Props) => h('text', {}, children),
  TextRow: ({ title, detail }: Props) => h('text', {}, title + ' ' + detail),
  ValueRow: ({ title, value }: Props) => h('text', {}, title + ' ' + value),
  LinkRow: ({ media, ...props }: Props) => h('button', props, media),
  ActionRow: (props: Props) => h('button', props),
  WebRow: (props: Props) => h('link', props),
  ToggleRow: ({ title, value, onChange, disabled }: Props) =>
    h('switch', { accessibilityLabel: title, value, onValueChange: onChange, disabled }),
  FieldRow: (props: Props) => h('field', props),
  PickerRow: (props: Props) => h('picker', props),
  Showcase: inside,
  ReactNativeRow: inside,
  StatusRows: ({ error, retry }: Props) =>
    error
      ? h(
          React.Fragment,
          null,
          h('text', {}, error),
          h('button', { title: 'Try again', onPress: retry }),
        )
      : null,
};

type Modifier = { name: string; args: unknown[] };
const modifier = (props: Props, name: string) =>
  (props.modifiers as Modifier[] | undefined)?.find((item) => item.name === name)?.args[0];
const pressable = ({ label, onPress, children, ...props }: Props) =>
  h(
    'pressable',
    {
      accessibilityLabel: modifier(props, 'accessibilityLabel') ?? label,
      disabled: modifier(props, 'disabled') ?? false,
      onPress,
    },
    children,
  );

/** Replaces `@expo/ui/swift-ui`, for tests that render src/ui and src/sheet themselves. */
export const swiftUI = {
  Host: inside,
  HStack: inside,
  Group: inside,
  RNHostView: inside,
  Image: () => null,
  ProgressView: () => null,
  Label: ({ title }: Props) => h('text', {}, title),
  Text: ({ children }: Props) => h('text', {}, children),
  Button: pressable,
  Toggle: ({ onIsOnChange, ...props }: Props) => pressable({ ...props, onPress: onIsOnChange }),
  // A menu's items are always in the tree; the system decides when they show.
  Menu: ({ label: _label, ...props }: Props) =>
    h('menu', { disabled: modifier(props, 'disabled') ?? false }, props.children),
  Picker: host('picker'),
  BottomSheet: ({ isPresented, onIsPresentedChange, children }: Props) =>
    isPresented ? h('modal', { onRequestClose: () => onIsPresentedChange(false) }, children) : null,
};
const names = [
  'accessibilityHint',
  'accessibilityLabel',
  'background',
  'buttonBorderShape',
  'buttonStyle',
  'contentShape',
  'controlSize',
  'disabled',
  'font',
  'foregroundStyle',
  'frame',
  'glassEffect',
  'labelsHidden',
  'minimumScaleFactor',
  'opacity',
  'padding',
  'pickerStyle',
  'presentationBackground',
  'presentationDetents',
  'presentationDragIndicator',
  'tag',
  'tint',
];
/** Replaces `@expo/ui/swift-ui/modifiers`. */
export const modifiers = {
  ...Object.fromEntries(names.map((name) => [name, (...args: unknown[]) => ({ name, args })])),
  shapes: { circle: () => 'circle' },
};
