import React, { useEffect, useRef } from 'react';
import { useWindowDimensions, View, type TextInputProps } from 'react-native';
import {
  Button as NativeButton,
  Form as NativeForm,
  HStack,
  Host,
  Image,
  Label,
  Link as NativeLink,
  Picker,
  ProgressView,
  RNHostView,
  Section as NativeSection,
  Spacer,
  Stepper,
  Text as NativeText,
  TextField,
  Toggle as NativeToggle,
  VStack,
  useNativeState,
} from '@expo/ui/swift-ui';
import {
  accessibilityLabel,
  autocorrectionDisabled,
  buttonStyle,
  contentShape,
  disabled as disabledModifier,
  font,
  foregroundStyle,
  frame,
  keyboardType as keyboardTypeModifier,
  lineLimit,
  listRowBackground,
  listRowInsets,
  listRowSeparator,
  multilineTextAlignment,
  onSubmit,
  pickerStyle,
  refreshable,
  scrollDismissesKeyboard,
  shapes,
  submitLabel,
  tag,
  textInputAutocapitalization,
  textSelection,
  tint,
} from '@expo/ui/swift-ui/modifiers';
import { Header } from './header';
import { symbols, type IconName } from './icon';
import { systemColors as colors } from './theme';

/**
 * Settings, account and other form pages: a SwiftUI Form under the system
 * navigation bar. Explanations and required wording go in section footers.
 */
export function FormScreen({
  children,
  refresh,
  ...header
}: Omit<React.ComponentProps<typeof Header>, 'background' | 'large'> & {
  children: React.ReactNode;
  /** Pull to refresh. */
  refresh?(): Promise<void>;
}) {
  return (
    <>
      <Header {...header} />
      <Host style={{ flex: 1 }} useViewportSizeMeasurement seedColor={colors.accent}>
        <NativeForm
          modifiers={[
            scrollDismissesKeyboard('interactively'),
            ...(refresh ? [refreshable(refresh)] : []),
          ]}
        >
          {children}
        </NativeForm>
      </Host>
    </>
  );
}

/** The rows of a form alone, for pages that have their own frame. */
export function FormBody({ children }: { children: React.ReactNode }) {
  return (
    <Host style={{ flex: 1 }} useViewportSizeMeasurement>
      <NativeForm>{children}</NativeForm>
    </Host>
  );
}

export function Section({
  title,
  footer,
  children,
}: {
  title?: string;
  footer?: string | false | null;
  children?: React.ReactNode;
}) {
  return (
    <NativeSection title={title} footer={footer ? <NativeText>{footer}</NativeText> : undefined}>
      {children}
    </NativeSection>
  );
}

const secondary = foregroundStyle({ type: 'hierarchical', style: 'secondary' });
const danger = foregroundStyle(colors.danger);

/** Text in its own row. */
export function Note({
  children,
  tone = 'normal',
  selectable = false,
}: {
  children: React.ReactNode;
  tone?: 'normal' | 'quiet' | 'strong' | 'danger';
  selectable?: boolean;
}) {
  return (
    <NativeText
      modifiers={[
        ...(tone === 'quiet' ? [font({ textStyle: 'subheadline' }), secondary] : []),
        ...(tone === 'strong' ? [font({ textStyle: 'headline' })] : []),
        ...(tone === 'danger' ? [danger] : []),
        ...(selectable ? [textSelection(true)] : []),
      ]}
    >
      {children}
    </NativeText>
  );
}

/** A heading with its text, such as a card's two sides. */
export function TextRow({ title, detail }: { title: string; detail: string }) {
  return (
    <VStack alignment="leading" spacing={3}>
      <NativeText modifiers={[font({ textStyle: 'headline' })]}>{title}</NativeText>
      <NativeText modifiers={[font({ textStyle: 'subheadline' }), secondary]}>{detail}</NativeText>
    </VStack>
  );
}

function Lead({ icon, media }: { icon?: IconName; media?: React.ReactElement }) {
  if (media) return <RNHostView matchContents>{media}</RNHostView>;
  if (!icon) return null;
  return (
    <Image
      systemName={symbols[icon].ios}
      size={17}
      color={colors.accent}
      modifiers={[frame({ width: 28 })]}
    />
  );
}

/** Leads to another page. */
export function LinkRow({
  title,
  detail,
  icon,
  media,
  value,
  label,
  onPress,
}: {
  title: string;
  detail?: string;
  icon?: IconName;
  /** React Native artwork at the leading edge, such as a cover. */
  media?: React.ReactElement;
  value?: string;
  label?: string;
  onPress(): void;
}) {
  return (
    <NativeButton
      onPress={onPress}
      modifiers={[
        buttonStyle('plain'),
        accessibilityLabel(label ?? [title, detail, value].filter(Boolean).join(', ')),
      ]}
    >
      <HStack spacing={12} modifiers={[contentShape(shapes.rectangle())]}>
        <Lead icon={icon} media={media} />
        <VStack alignment="leading" spacing={2}>
          <NativeText>{title}</NativeText>
          {detail ? (
            <NativeText modifiers={[font({ textStyle: 'subheadline' }), secondary]}>
              {detail}
            </NativeText>
          ) : null}
        </VStack>
        <Spacer />
        {value ? <NativeText modifiers={[secondary]}>{value}</NativeText> : null}
        <Image
          systemName="chevron.right"
          modifiers={[
            font({ size: 13, weight: 'semibold' }),
            foregroundStyle({ type: 'hierarchical', style: 'tertiary' }),
          ]}
        />
      </HStack>
    </NativeButton>
  );
}

/** Opens a web page. */
export function WebRow({ title, url }: { title: string; url: string }) {
  return <NativeLink label={title} destination={url} />;
}

export function ValueRow({ title, value }: { title: string; value: string }) {
  return (
    <HStack>
      <NativeText>{title}</NativeText>
      <Spacer />
      <NativeText modifiers={[secondary, multilineTextAlignment('trailing'), textSelection(true)]}>
        {value}
      </NativeText>
    </HStack>
  );
}

/** An action in the list. */
export function ActionRow({
  title,
  label,
  icon,
  onPress,
  destructive = false,
  disabled = false,
  loading = false,
  strong = false,
}: {
  title: string;
  label?: string;
  icon?: IconName;
  onPress(): void;
  destructive?: boolean;
  disabled?: boolean;
  loading?: boolean;
  strong?: boolean;
}) {
  const color = foregroundStyle(
    disabled
      ? { type: 'hierarchical', style: 'tertiary' }
      : destructive
        ? colors.danger
        : colors.accent,
  );
  return (
    <NativeButton
      role={destructive ? 'destructive' : undefined}
      onPress={onPress}
      modifiers={[
        disabledModifier(disabled || loading),
        ...(label ? [accessibilityLabel(label)] : []),
      ]}
    >
      <HStack spacing={12}>
        {icon ? (
          <Label title={title} systemImage={symbols[icon].ios} modifiers={[color]} />
        ) : (
          <NativeText modifiers={[color, ...(strong ? [font({ textStyle: 'headline' })] : [])]}>
            {title}
          </NativeText>
        )}
        <Spacer />
        {loading ? <ProgressView /> : null}
      </HStack>
    </NativeButton>
  );
}

export function ToggleRow({
  title,
  icon,
  value,
  onChange,
  disabled = false,
}: {
  title: string;
  icon?: IconName;
  value: boolean;
  onChange(value: boolean): void;
  disabled?: boolean;
}) {
  return (
    <NativeToggle
      label={title}
      systemImage={icon && symbols[icon].ios}
      isOn={value}
      onIsOnChange={onChange}
      modifiers={[tint(colors.accentFill), disabledModifier(disabled)]}
    />
  );
}

export function StepperRow({
  title,
  value,
  min,
  max,
  onChange,
  disabled = false,
}: {
  title: string;
  value: number;
  min: number;
  max: number;
  onChange(value: number): void;
  disabled?: boolean;
}) {
  return (
    <Stepper
      label={title}
      value={value}
      min={min}
      max={max}
      onValueChange={onChange}
      modifiers={[disabledModifier(disabled)]}
    />
  );
}

/** One choice from a list: a pull-down menu, or visible rows with `inline`. */
export function PickerRow<Value extends string | null>({
  title,
  icon,
  options,
  selected,
  onSelect,
  inline = false,
  disabled = false,
}: {
  title: string;
  icon?: IconName;
  options: readonly { value: Value; title: string }[];
  selected: Value;
  onSelect(value: Value): void;
  inline?: boolean;
  disabled?: boolean;
}) {
  return (
    <Picker<number>
      label={
        icon ? (
          <HStack spacing={12}>
            <Lead icon={icon} />
            <NativeText>{title}</NativeText>
          </HStack>
        ) : (
          title
        )
      }
      selection={options.findIndex((option) => option.value === selected)}
      onSelectionChange={(index) => {
        const next = options[index];
        if (next && next.value !== selected) onSelect(next.value);
      }}
      modifiers={[pickerStyle(inline ? 'inline' : 'menu'), disabledModifier(disabled)]}
    >
      {options.map((option, index) => (
        <NativeText key={option.value ?? 'none'} modifiers={[tag(index)]}>
          {option.title}
        </NativeText>
      ))}
    </Picker>
  );
}

export type FieldRowProps = Pick<
  TextInputProps,
  'placeholder' | 'maxLength' | 'multiline' | 'autoFocus' | 'keyboardType' | 'autoCapitalize'
> & {
  label: string;
  value: string;
  onChangeText(value: string): void;
  onSubmitEditing?(): void;
  autoCorrect?: boolean;
  editable?: boolean;
  /** Shows the label before a short value, for fields with no section title of their own. */
  inline?: boolean;
};

export function FieldRow({
  label,
  value,
  onChangeText,
  onSubmitEditing,
  placeholder,
  maxLength,
  multiline = false,
  autoFocus = false,
  keyboardType,
  autoCapitalize,
  autoCorrect = true,
  editable = true,
  inline = false,
}: FieldRowProps) {
  const text = useNativeState(value);
  // The field owns what is typed; this carries changes made elsewhere into it.
  const shown = useRef(value);
  useEffect(() => {
    if (value === shown.current) return;
    shown.current = value;
    text.value = value;
  }, [value, text]);
  const field = (
    <TextField
      text={text}
      placeholder={placeholder ?? label}
      autoFocus={autoFocus}
      maxLength={maxLength}
      axis={multiline ? 'vertical' : 'horizontal'}
      onTextChange={(next) => {
        shown.current = next;
        onChangeText(next);
      }}
      modifiers={[
        accessibilityLabel(label),
        disabledModifier(!editable),
        ...(multiline ? [lineLimit({ min: 3, max: 12 })] : []),
        ...(inline ? [multilineTextAlignment('trailing')] : []),
        ...(autoCorrect ? [] : [autocorrectionDisabled(true)]),
        ...(autoCapitalize
          ? [textInputAutocapitalization(autoCapitalize === 'none' ? 'never' : autoCapitalize)]
          : []),
        ...(keyboardType === 'number-pad' ? [keyboardTypeModifier('numeric')] : []),
        ...(onSubmitEditing ? [submitLabel('done'), onSubmit(onSubmitEditing)] : []),
      ]}
    />
  );
  return inline ? (
    <HStack>
      <NativeText>{label}</NativeText>
      <Spacer />
      {field}
    </HStack>
  ) : (
    field
  );
}

/** React Native content as an ordinary row, such as a palette. */
export function ReactNativeRow({ children }: { children: React.ReactElement }) {
  // The row proposes no width of its own, and content that wraps needs one.
  const width = Math.min(useWindowDimensions().width, 640) - 64;
  return (
    <RNHostView matchContents>
      <View style={{ width }}>{children}</View>
    </RNHostView>
  );
}

/** React Native content across the full width of the form, on its background. */
export function Showcase({ children }: { children: React.ReactElement }) {
  return (
    <NativeSection>
      <HStack
        modifiers={[
          frame({ maxWidth: Infinity }),
          listRowBackground('clear'),
          listRowInsets({ top: 0, bottom: 0, leading: 0, trailing: 0 }),
          listRowSeparator('hidden'),
        ]}
      >
        <RNHostView matchContents>{children}</RNHostView>
      </HStack>
    </NativeSection>
  );
}

/** Loading and failure for a section fed by the server. */
export function StatusRows({
  loading,
  error,
  retry,
}: {
  loading: boolean;
  error: string | null;
  retry(): void;
}) {
  if (error)
    return (
      <Section>
        <Note tone="danger">{error}</Note>
        <ActionRow title="Try again" icon="sync" onPress={retry} />
      </Section>
    );
  return loading ? (
    <Section>
      <ProgressView modifiers={[frame({ maxWidth: Infinity }), listRowBackground('clear')]} />
    </Section>
  ) : null;
}
