import React from 'react';
import type { ColorValue, StyleProp, ViewStyle } from 'react-native';
import {
  Button as NativeButton,
  HStack,
  Host,
  Image,
  Label,
  Menu,
  Picker,
  ProgressView,
  Text as NativeText,
  Toggle,
} from '@expo/ui/swift-ui';
import {
  accessibilityHint as accessibilityHintModifier,
  accessibilityLabel,
  background,
  buttonBorderShape,
  buttonStyle,
  contentShape,
  controlSize,
  disabled as disabledModifier,
  font,
  foregroundStyle,
  frame,
  glassEffect,
  labelsHidden,
  minimumScaleFactor,
  opacity,
  padding,
  pickerStyle,
  shapes,
  tag,
  tint,
  type ModifierConfig,
} from '@expo/ui/swift-ui/modifiers';
import { isLiquidGlassAvailable } from 'expo-glass-effect';
import { colors } from './brand';
import { ink, white } from './covers';
import { symbols, type IconName } from './icon';

/** SwiftUI controls for use inside React Native layouts. Form screens use form.tsx. */

// Liquid Glass from iOS 26. Earlier systems get the matching bordered styles.
const glass = isLiquidGlassAvailable();
const prominent = buttonStyle(glass ? 'glassProminent' : 'borderedProminent');
const quiet = buttonStyle(glass ? 'glass' : 'bordered');

// Their size comes from React Native, so the keyboard and the notch must not move them.
const island = { ignoreSafeArea: 'all' } as const;

type ButtonVariant = keyof typeof buttonLooks;
const buttonLooks = {
  primary: { style: prominent, tint: colors.accentFill, text: colors.onFill },
  secondary: { style: quiet, tint: colors.ink, text: colors.ink },
  solid: { style: prominent, tint: colors.ink, text: colors.onInk },
  // On a deck's colour, which is the same in light and dark: white on deep ones, ink on pale ones.
  onDeep: { style: prominent, tint: white, text: ink },
  onPale: { style: prominent, tint: ink, text: white },
  danger: { style: prominent, tint: colors.dangerFill, text: colors.onFill },
  ghost: { style: buttonStyle('borderless'), tint: colors.ink, text: colors.ink },
} satisfies Record<string, { style: ModifierConfig; tint: ColorValue; text: ColorValue }>;

/** A button with a visible title. Fills its container unless `fit` is set. */
export function Button({
  title,
  label,
  onPress,
  variant = 'primary',
  icon,
  disabled = false,
  loading = false,
  size = 'normal',
  color,
  fit = false,
}: {
  title: string;
  /** Spoken name, when it says more than the title. */
  label?: string;
  onPress(): void;
  variant?: ButtonVariant;
  icon?: IconName;
  size?: 'compact' | 'normal';
  disabled?: boolean;
  loading?: boolean;
  /** Text colour override, for ghost actions printed on a cover. */
  color?: ColorValue;
  fit?: boolean;
}) {
  const look = buttonLooks[variant];
  // A disabled prominent button turns gray, so its text cannot stay white.
  const text = disabled ? colors.faint : (color ?? look.text);
  const compact = size === 'compact';
  return (
    <Host
      {...island}
      matchContents={fit ? true : { vertical: true }}
      style={fit ? { alignSelf: 'center' } : { alignSelf: 'stretch' }}
    >
      <NativeButton
        onPress={onPress}
        modifiers={[
          look.style,
          buttonBorderShape('capsule'),
          controlSize(compact ? 'regular' : 'large'),
          tint(look.tint),
          disabledModifier(disabled || loading),
          accessibilityLabel(label ?? title),
        ]}
      >
        <HStack
          spacing={8}
          modifiers={[
            ...(fit ? [] : [frame({ maxWidth: Infinity })]),
            padding({ vertical: compact ? 3 : 5 }),
          ]}
        >
          {loading ? (
            <ProgressView modifiers={[tint(text)]} />
          ) : icon ? (
            <Image systemName={symbols[icon].ios} size={compact ? 15 : 17} color={text} />
          ) : null}
          <NativeText
            modifiers={[
              font({ textStyle: compact ? 'subheadline' : 'headline', weight: 'semibold' }),
              foregroundStyle(text),
              minimumScaleFactor(0.8),
            ]}
          >
            {title}
          </NativeText>
        </HStack>
      </NativeButton>
    </Host>
  );
}

// Glass over a pale deck stays light in the dark, where dark glass would only look dirty.
const schemeOn = (color: ColorValue) => (color === ink ? 'light' : undefined);

const roundLabel = (size: number) => [
  font({ size: Math.round(size * 0.42), weight: 'semibold' }),
  frame({ width: size, height: size }),
  contentShape(shapes.circle()),
];
const roundSurface = (color: ColorValue, fill?: ColorValue) => [
  // Glass is light on any colour, so its symbols stay dark, as in the navigation bar.
  foregroundStyle(!fill && glass ? colors.ink : color),
  ...(fill
    ? [background(fill, shapes.circle())]
    : glass
      ? [glassEffect({ glass: { variant: 'regular', interactive: true }, shape: 'circle' })]
      : [background('#7878801F', shapes.circle())]),
];

/** A round symbol button. */
export function IconButton({
  icon,
  label,
  hint,
  onPress,
  color = colors.ink,
  background: fill,
  disabled = false,
  size = 44,
  style,
}: {
  icon: IconName;
  label: string;
  hint?: string;
  onPress(): void;
  color?: ColorValue;
  /** A solid circle. Without it the button is glass. */
  background?: ColorValue;
  disabled?: boolean;
  /** Diameter. */
  size?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Host
      {...island}
      colorScheme={schemeOn(color)}
      style={[{ width: size, height: size }, style]}
    >
      <NativeButton
        onPress={onPress}
        modifiers={[
          buttonStyle('plain'),
          disabledModifier(disabled),
          ...(disabled ? [opacity(0.5)] : []),
          accessibilityLabel(label),
          ...(hint ? [accessibilityHintModifier(hint)] : []),
        ]}
      >
        <Image
          systemName={symbols[icon].ios}
          modifiers={[...roundLabel(size), ...roundSurface(color, fill)]}
        />
      </NativeButton>
    </Host>
  );
}

export type MenuItem = {
  title: string;
  icon?: IconName;
  onPress(): void;
  /** Shows a checkmark: this item is the current choice. */
  selected?: boolean;
  destructive?: boolean;
  disabled?: boolean;
};

export function MenuItems({ items }: { items: readonly MenuItem[] }) {
  return items.map((item, index) =>
    item.selected === undefined ? (
      <NativeButton
        key={index + item.title}
        label={item.title}
        systemImage={item.icon && symbols[item.icon].ios}
        role={item.destructive ? 'destructive' : undefined}
        onPress={item.onPress}
        modifiers={item.disabled ? [disabledModifier(true)] : undefined}
      />
    ) : (
      <Toggle
        key={index + item.title}
        label={item.title}
        isOn={item.selected}
        onIsOnChange={item.onPress}
      />
    ),
  );
}

/** A symbol or a labelled pill that opens a pull-down menu. */
export function MenuButton({
  title,
  icon,
  label,
  items,
  color = colors.ink,
  disabled = false,
  size = 44,
  style,
}: {
  /** Visible text. Without it the button is a round symbol. */
  title?: string;
  icon: IconName;
  label: string;
  items: readonly MenuItem[];
  color?: ColorValue;
  disabled?: boolean;
  size?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Host
      {...island}
      colorScheme={schemeOn(color)}
      matchContents={!!title}
      style={[title ? null : { width: size, height: size }, style]}
    >
      <Menu
        label={
          title ? (
            <Label
              title={title}
              systemImage={symbols[icon].ios}
              modifiers={[
                font({ textStyle: 'subheadline', weight: 'semibold' }),
                foregroundStyle(color),
                padding({ horizontal: 4, vertical: 3 }),
              ]}
            />
          ) : (
            <Image
              systemName={symbols[icon].ios}
              modifiers={[...roundLabel(size), ...roundSurface(color)]}
            />
          )
        }
        modifiers={[
          title ? quiet : buttonStyle('plain'),
          ...(title ? [buttonBorderShape('capsule')] : []),
          tint(colors.ink),
          disabledModifier(disabled),
          accessibilityLabel(label),
        ]}
      >
        <MenuItems items={items} />
      </Menu>
    </Host>
  );
}

/** One choice from a short set, as a segmented control. */
export function Choices<Value extends string | number | null>({
  options,
  selected,
  onSelect,
  disabled = false,
  label,
}: {
  options: readonly { value: Value; title: string; label?: string }[];
  selected: Value;
  onSelect(value: Value): void;
  disabled?: boolean;
  label: string;
}) {
  // SwiftUI tags cannot be null, so options are addressed by position.
  return (
    <Host {...island} matchContents={{ vertical: true }} style={{ alignSelf: 'stretch' }}>
      <Picker<number>
        label={label}
        selection={options.findIndex((option) => option.value === selected)}
        onSelectionChange={(index) => {
          const next = options[index];
          if (next && next.value !== selected) onSelect(next.value);
        }}
        modifiers={[
          pickerStyle('segmented'),
          labelsHidden(),
          controlSize('large'),
          disabledModifier(disabled),
        ]}
      >
        {options.map((option, index) => (
          <NativeText
            key={String(option.value)}
            modifiers={[tag(index), accessibilityLabel(option.label ?? option.title)]}
          >
            {option.title}
          </NativeText>
        ))}
      </Picker>
    </Host>
  );
}
