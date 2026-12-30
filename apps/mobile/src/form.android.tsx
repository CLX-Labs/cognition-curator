import React, { useEffect, useRef, useState } from 'react';
import { useWindowDimensions, View, type ColorValue } from 'react-native';
import * as Linking from 'expo-linking';
import {
  Box,
  CircularProgressIndicator,
  Column,
  DropdownMenu,
  DropdownMenuItem,
  PullToRefreshBox,
  RadioButton,
  RNHostView,
  Row,
  Spacer,
  Surface,
  Switch,
  Text as NativeText,
  TextField,
  useNativeState,
} from '@expo/ui/jetpack-compose';
import {
  clip,
  defaultMinSize,
  fillMaxSize,
  fillMaxWidth,
  imePadding,
  padding,
  selectable,
  semantics,
  Shapes,
  size,
  toggleable,
  verticalScroll,
  weight,
  width,
} from '@expo/ui/jetpack-compose/modifiers';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ComposeHost, fade, Symbol } from './compose.android';
import type * as Base from './form';
import { Header } from './header';
import type { IconName } from './symbols';
import { useColors } from './theme';

export type { FieldRowProps } from './form';

/** Outside the groups, and inside a row. */
const MARGIN = 16;
/** What a row's text and trailing control keep between them. */
const GAP = 16;

function Rows({ children }: { children: React.ReactNode }) {
  const { bottom } = useSafeAreaInsets();
  return (
    <Column
      verticalArrangement={{ spacedBy: 20 }}
      horizontalAlignment="center"
      modifiers={[
        fillMaxSize(),
        imePadding(),
        verticalScroll(),
        padding(MARGIN, 8, MARGIN, 24 + Math.round(bottom)),
      ]}
    >
      {children}
    </Column>
  );
}

/** The rows of a form alone, for pages that have their own frame. */
export function FormBody({ children }: { children: React.ReactNode }) {
  return (
    <ComposeHost style={{ flex: 1 }} useViewportSizeMeasurement>
      <Rows>{children}</Rows>
    </ComposeHost>
  );
}

/**
 * Settings, account and other form pages: groups of Material rows under the top app
 * bar. Explanations and required wording go in section footers.
 */
export function FormScreen({
  children,
  refresh,
  ...header
}: React.ComponentProps<typeof Base.FormScreen>) {
  const colors = useColors();
  const [refreshing, setRefreshing] = useState(false);
  const rows = <Rows>{children}</Rows>;
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Header {...header} />
      <ComposeHost style={{ flex: 1 }} useViewportSizeMeasurement>
        {refresh ? (
          <PullToRefreshBox
            isRefreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void refresh().finally(() => setRefreshing(false));
            }}
            contentAlignment="topCenter"
            indicator={{ color: colors.accent, containerColor: colors.raised }}
            modifiers={[fillMaxSize()]}
          >
            {rows}
          </PullToRefreshBox>
        ) : (
          rows
        )}
      </ComposeHost>
    </View>
  );
}

/** Rows joined into one rounded group, with a sliver of the page between them. */
export function Section({ title, footer, children }: React.ComponentProps<typeof Base.Section>) {
  const colors = useColors();
  return (
    <Column verticalArrangement={{ spacedBy: 8 }} modifiers={[fillMaxWidth()]}>
      {title ? (
        <NativeText
          color={String(colors.accent)}
          style={{ typography: 'labelLarge', fontWeight: '600' }}
          modifiers={[padding(MARGIN, 0, MARGIN, 0)]}
        >
          {title}
        </NativeText>
      ) : null}
      <Column
        verticalArrangement={{ spacedBy: 2 }}
        modifiers={[fillMaxWidth(), clip(Shapes.RoundedCorner(22))]}
      >
        {children}
      </Column>
      {footer ? (
        <NativeText
          color={String(colors.muted)}
          style={{ typography: 'bodySmall' }}
          modifiers={[padding(MARGIN, 0, MARGIN, 0)]}
        >
          {footer}
        </NativeText>
      ) : null}
    </Column>
  );
}

/** The surface and spacing of every row. With `onPress` the whole row takes the ripple. */
function FormRow({
  children,
  label,
  onPress,
  enabled = true,
  modifiers = [],
}: {
  children: React.ReactNode;
  label?: string;
  onPress?(): void;
  enabled?: boolean;
  /** Before the padding, so they cover the row to its edges. */
  modifiers?: React.ComponentProps<typeof Row>['modifiers'];
}) {
  const colors = useColors();
  return (
    <Surface
      color={colors.surface}
      contentColor={colors.ink}
      enabled={enabled}
      onClick={onPress}
      modifiers={[fillMaxWidth(), ...(label ? [semantics({ contentDescription: label })] : [])]}
    >
      <Row
        verticalAlignment="center"
        horizontalArrangement={{ spacedBy: GAP }}
        modifiers={[
          fillMaxWidth(),
          ...modifiers,
          defaultMinSize({ minHeight: 56 }),
          padding(MARGIN, 12, MARGIN, 12),
        ]}
      >
        {children}
      </Row>
    </Surface>
  );
}

function RowText({
  title,
  detail,
  color,
  strong = false,
}: {
  title: string;
  detail?: string;
  color?: ColorValue;
  strong?: boolean;
}) {
  const colors = useColors();
  return (
    <Column modifiers={[weight(1)]} verticalArrangement={{ spacedBy: 2 }}>
      <NativeText
        color={String(color ?? colors.ink)}
        style={{ typography: 'bodyLarge', fontWeight: strong ? '600' : undefined }}
      >
        {title}
      </NativeText>
      {detail ? (
        <NativeText color={String(colors.muted)} style={{ typography: 'bodyMedium' }}>
          {detail}
        </NativeText>
      ) : null}
    </Column>
  );
}

function Lead({ icon, media }: { icon?: IconName; media?: React.ReactElement }) {
  const colors = useColors();
  if (media) return <RNHostView matchContents>{media}</RNHostView>;
  return icon ? <Symbol name={icon} color={colors.accent} /> : null;
}

const Busy = () => {
  const colors = useColors();
  return (
    <CircularProgressIndicator
      color={colors.accent}
      trackColor="transparent"
      strokeWidth={2.5}
      modifiers={[size(22, 22)]}
    />
  );
};

/** Text in its own row. */
export function Note({ children, tone = 'normal' }: React.ComponentProps<typeof Base.Note>) {
  const colors = useColors();
  const color = {
    normal: colors.ink,
    strong: colors.ink,
    quiet: colors.muted,
    danger: colors.danger,
  };
  return (
    <FormRow>
      <NativeText
        color={String(color[tone])}
        style={{
          typography:
            tone === 'strong' ? 'titleMedium' : tone === 'quiet' ? 'bodyMedium' : 'bodyLarge',
        }}
        modifiers={[weight(1)]}
      >
        {children}
      </NativeText>
    </FormRow>
  );
}

/** A heading with its text, such as a card's two sides. */
export function TextRow({ title, detail }: { title: string; detail: string }) {
  return (
    <FormRow>
      <RowText title={title} detail={detail} strong />
    </FormRow>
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
}: React.ComponentProps<typeof Base.LinkRow>) {
  const colors = useColors();
  return (
    <FormRow label={label ?? [title, detail, value].filter(Boolean).join(', ')} onPress={onPress}>
      <Lead icon={icon} media={media} />
      <RowText title={title} detail={detail} />
      {value ? (
        <NativeText color={String(colors.muted)} style={{ typography: 'bodyLarge' }}>
          {value}
        </NativeText>
      ) : null}
      <Symbol name="forward" size={20} color={colors.faint} />
    </FormRow>
  );
}

/** Opens a web page. */
export function WebRow({ title, url }: { title: string; url: string }) {
  const colors = useColors();
  return (
    <FormRow
      label={title + ', opens in the browser'}
      onPress={() => void Linking.openURL(url).catch(() => undefined)}
    >
      <RowText title={title} />
      <Symbol name="open_in_new" size={20} color={colors.faint} />
    </FormRow>
  );
}

export function ValueRow({ title, value }: { title: string; value: string }) {
  const colors = useColors();
  return (
    <FormRow>
      <NativeText style={{ typography: 'bodyLarge' }}>{title}</NativeText>
      <NativeText
        color={String(colors.muted)}
        style={{ typography: 'bodyLarge', textAlign: 'end' }}
        modifiers={[weight(1)]}
      >
        {value}
      </NativeText>
    </FormRow>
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
}: React.ComponentProps<typeof Base.ActionRow>) {
  const colors = useColors();
  const color = disabled ? fade(colors.ink, 0.38) : destructive ? colors.danger : colors.accent;
  return (
    <FormRow label={label ?? title} enabled={!disabled && !loading} onPress={onPress}>
      {icon ? <Symbol name={icon} color={color} /> : null}
      <RowText title={title} color={color} strong={strong || !icon} />
      {loading ? <Busy /> : null}
    </FormRow>
  );
}

export function ToggleRow({
  title,
  icon,
  value,
  onChange,
  disabled = false,
}: React.ComponentProps<typeof Base.ToggleRow>) {
  const colors = useColors();
  return (
    <FormRow
      modifiers={disabled ? [] : [toggleable(value, () => onChange(!value), { role: 'switch' })]}
    >
      <Lead icon={icon} />
      <RowText title={title} />
      <Switch
        value={value}
        enabled={!disabled}
        // The row takes the touch and speaks for the switch.
        onCheckedChange={onChange}
        colors={{
          checkedTrackColor: colors.accentFill,
          checkedThumbColor: colors.onFill,
          uncheckedTrackColor: colors.surfaceStrong,
          uncheckedThumbColor: colors.faint,
          uncheckedBorderColor: colors.faint,
        }}
      />
    </FormRow>
  );
}

/** One choice from a list: a drop-down menu, or visible rows with `inline`. */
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
  const colors = useColors();
  const [open, setOpen] = useState(false);
  const choose = (value: Value) => {
    if (value !== selected) onSelect(value);
  };
  if (inline)
    return options.map((option) => (
      <FormRow
        key={option.value ?? 'none'}
        modifiers={
          disabled
            ? []
            : [selectable(option.value === selected, () => choose(option.value), 'radioButton')]
        }
      >
        <RadioButton
          selected={option.value === selected}
          enabled={!disabled}
          colors={{ selectedColor: colors.accent, unselectedColor: colors.faint }}
        />
        <RowText title={option.title} />
      </FormRow>
    ));
  const shown = options.find((option) => option.value === selected)?.title ?? '';
  return (
    <FormRow label={title + ', ' + shown} enabled={!disabled} onPress={() => setOpen(true)}>
      <Lead icon={icon} />
      <RowText title={title} />
      <DropdownMenu expanded={open} onDismissRequest={() => setOpen(false)} color={colors.raised}>
        <DropdownMenu.Trigger>
          <Row verticalAlignment="center">
            <NativeText
              color={String(colors.muted)}
              maxLines={1}
              overflow="ellipsis"
              style={{ typography: 'bodyLarge' }}
            >
              {shown}
            </NativeText>
            <Symbol name="arrow_drop_down" color={colors.muted} />
          </Row>
        </DropdownMenu.Trigger>
        <DropdownMenu.Items>
          {options.map((option) => (
            <DropdownMenuItem
              key={option.value ?? 'none'}
              onClick={() => {
                setOpen(false);
                choose(option.value);
              }}
            >
              <DropdownMenuItem.LeadingIcon>
                {option.value === selected ? (
                  <Symbol name="check" color={colors.accent} />
                ) : (
                  <Spacer modifiers={[size(24, 24)]} />
                )}
              </DropdownMenuItem.LeadingIcon>
              <DropdownMenuItem.Text>
                <NativeText color={String(colors.ink)} style={{ typography: 'bodyLarge' }}>
                  {option.title}
                </NativeText>
              </DropdownMenuItem.Text>
            </DropdownMenuItem>
          ))}
        </DropdownMenu.Items>
      </DropdownMenu>
    </FormRow>
  );
}

const capitalization = {
  none: 'none',
  characters: 'characters',
  words: 'words',
  sentences: 'sentences',
} as const;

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
  autoCapitalize = 'sentences',
  autoCorrect = true,
  editable = true,
}: Base.FieldRowProps) {
  const colors = useColors();
  const text = useNativeState(value);
  // The field owns what is typed; this carries changes made elsewhere into it.
  const shown = useRef(value);
  useEffect(() => {
    if (value === shown.current) return;
    shown.current = value;
    text.value = value;
  }, [value, text]);
  return (
    <TextField
      value={text}
      autoFocus={autoFocus}
      enabled={editable}
      maxLength={maxLength}
      singleLine={!multiline}
      minLines={multiline ? 3 : 1}
      maxLines={multiline ? 12 : 1}
      textStyle={{ fontSize: 17 }}
      keyboardOptions={{
        capitalization: capitalization[autoCapitalize],
        autoCorrectEnabled: autoCorrect,
        keyboardType: keyboardType === 'number-pad' ? 'number' : 'text',
        imeAction: multiline ? 'default' : 'done',
      }}
      keyboardActions={onSubmitEditing ? { onDone: () => onSubmitEditing() } : undefined}
      onValueChange={(next) => {
        shown.current = next;
        onChangeText(next);
      }}
      colors={{
        focusedContainerColor: colors.surface,
        unfocusedContainerColor: colors.surface,
        disabledContainerColor: colors.surface,
        focusedTextColor: colors.ink,
        unfocusedTextColor: colors.ink,
        disabledTextColor: fade(colors.ink, 0.5),
        cursorColor: colors.accent,
        focusedIndicatorColor: colors.accent,
        unfocusedIndicatorColor: 'transparent',
        disabledIndicatorColor: 'transparent',
        focusedLabelColor: colors.accent,
        unfocusedLabelColor: colors.muted,
        focusedPlaceholderColor: colors.faint,
        unfocusedPlaceholderColor: colors.faint,
      }}
      modifiers={[fillMaxWidth()]}
    >
      <TextField.Label>
        <NativeText>{label}</NativeText>
      </TextField.Label>
      {placeholder && placeholder !== label ? (
        <TextField.Placeholder>
          <NativeText style={{ fontSize: 17 }}>{placeholder}</NativeText>
        </TextField.Placeholder>
      ) : null}
    </TextField>
  );
}

/** React Native content as an ordinary row, such as a palette. */
export function ReactNativeRow({ children }: { children: React.ReactElement }) {
  const room = Math.min(useWindowDimensions().width, 640) - MARGIN * 4;
  return (
    <FormRow>
      <RNHostView matchContents>
        <View style={{ width: room }}>{children}</View>
      </RNHostView>
    </FormRow>
  );
}

/** React Native content across the full width of the form, on its background. */
export function Showcase({ children }: { children: React.ReactElement }) {
  const room = Math.min(useWindowDimensions().width, 640) - MARGIN * 2;
  return (
    <Box contentAlignment="center" modifiers={[fillMaxWidth()]}>
      <RNHostView matchContents>
        <View style={{ maxWidth: room }}>{children}</View>
      </RNHostView>
    </Box>
  );
}

/** Loading and failure for a section fed by the server. */
export function StatusRows({
  loading,
  error,
  retry,
}: React.ComponentProps<typeof Base.StatusRows>) {
  if (error)
    return (
      <Section>
        <Note tone="danger">{error}</Note>
        <ActionRow title="Try again" icon="sync" onPress={retry} />
      </Section>
    );
  return loading ? (
    <Box contentAlignment="center" modifiers={[fillMaxWidth(), padding(0, 24, 0, 24)]}>
      <Busy />
    </Box>
  ) : null;
}
