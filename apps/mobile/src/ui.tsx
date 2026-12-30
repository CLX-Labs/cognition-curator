import React, { createContext, useContext, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useSegments } from 'expo-router';
import { useStore } from './store';
import { colors, fonts, gutter, radius, TypographyContext } from './brand';
import type { CoverPalette } from './covers';
import { Icon, type IconName } from './icon';
import { PopWhen, PressScale } from './motion';
import { descenderRoom } from './poster-type';
import { Text } from './text';

export { colors, fonts } from './brand';
export { Text } from './text';

export function reportError(error: unknown) {
  Alert.alert('Could not finish', error instanceof Error ? error.message : 'Please try again.');
}

export function BrandHeader() {
  return (
    <View style={[s.row, { gap: 10 }]}>
      <Image
        source={require('../assets/icon.png')}
        accessible={false}
        style={{ width: 34, height: 34, borderRadius: 8 }}
      />
      <Text style={{ fontSize: 19, lineHeight: 24, fontWeight: '700' }}>Recollect AI</Text>
    </View>
  );
}

export function SyncNotice({ feedback = 'all' }: { feedback?: 'all' | 'errors' }) {
  const { data, syncState, sync } = useStore();
  const issues = data.issues.length;
  if (
    !issues &&
    syncState !== 'offline' &&
    (feedback === 'errors' || (!data.pending && syncState !== 'syncing'))
  )
    return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={issues ? 'Review synchronization issues' : 'Synchronize library'}
      style={({ pressed }) => [s.sync, pressed && s.pressed]}
      onPress={() => {
        if (issues) router.navigate('/profile');
        else void sync();
      }}
    >
      <Text style={s.syncText}>
        {issues
          ? issues + ' changes need attention'
          : syncState === 'offline'
            ? 'Offline · your library is available'
            : syncState === 'syncing'
              ? 'Synchronizing your library…'
              : data.pending + ' changes saved on this device'}
      </Text>
      <Icon name={issues ? 'forward' : 'sync'} size={18} />
    </Pressable>
  );
}

/**
 * The page frame. Pass `cover` to print the header in a deck's colour, with the
 * content on a white sheet below it, or `full` to keep the whole page in colour.
 */
export function Screen({
  children,
  title,
  heading,
  eyebrow,
  action,
  leading,
  subtitle,
  footer,
  scrollRef,
  syncFeedback = 'all',
  cover,
  art,
  full = false,
}: {
  children?: React.ReactNode;
  title?: string;
  /** Replaces the title text, for a title that is also a switch. */
  heading?: React.ReactNode;
  eyebrow?: string;
  action?: React.ReactNode;
  leading?: React.ReactNode;
  subtitle?: string;
  footer?: React.ReactNode;
  scrollRef?: React.Ref<ScrollView>;
  syncFeedback?: 'all' | 'errors';
  cover?: CoverPalette;
  art?: React.ReactNode;
  full?: boolean;
}) {
  const segments = useSegments();
  const tint = cover && { color: cover.text };
  const header = (
    <>
      {leading}
      {(title || heading || eyebrow || subtitle || action) && (
        <View style={{ gap: 4 }}>
          {eyebrow && <Text style={[s.eyebrow, tint]}>{eyebrow}</Text>}
          <View style={s.header}>
            <View style={{ flex: 1, minWidth: 0 }}>
              {heading ??
                (!!title && (
                  <Text accessibilityRole="header" style={[cover ? s.poster : s.title, tint]}>
                    {title}
                  </Text>
                ))}
            </View>
            {action}
          </View>
          {subtitle && <Text style={[s.subtitle, tint]}>{subtitle}</Text>}
        </View>
      )}
      {art}
    </>
  );
  const sheet = !!cover && !full;
  return (
    <SafeAreaView
      style={[s.safe, cover && { backgroundColor: cover.ground }]}
      edges={['top', 'left', 'right']}
    >
      <StatusBar
        barStyle={cover && cover.text === colors.onInk ? 'light-content' : 'dark-content'}
      />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={sheet ? { flexGrow: 1 } : s.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        >
          {sheet ? (
            <>
              <View style={[s.content, s.coverHeader]}>{header}</View>
              <View style={s.sheet}>
                <View style={[s.content, { paddingTop: 0, paddingBottom: 0 }]}>
                  <SyncNotice feedback={syncFeedback} />
                  {children}
                </View>
                {Platform.OS === 'ios' && <View pointerEvents="none" style={s.overscroll} />}
              </View>
            </>
          ) : (
            <>
              {header}
              <SyncNotice feedback={syncFeedback} />
              {children}
            </>
          )}
        </ScrollView>
        {footer && (
          <SafeAreaView
            edges={segments[0] === '(tabs)' ? [] : ['bottom']}
            style={[s.footer, full && cover && { backgroundColor: cover.ground }]}
          >
            <View style={s.footerContent}>{footer}</View>
          </SafeAreaView>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** Inside a tinted panel, controls turn white so they stay visible on the surface. */
const OnTint = createContext(false);

type ButtonVariant = 'primary' | 'secondary' | 'solid' | 'inverse' | 'danger' | 'ghost';
const buttonColors: Record<ButtonVariant, { background: string; text: string }> = {
  primary: { background: colors.accent, text: colors.onInk },
  secondary: { background: colors.surface, text: colors.ink },
  solid: { background: colors.ink, text: colors.onInk },
  inverse: { background: colors.background, text: colors.ink },
  danger: { background: colors.danger, text: colors.onInk },
  ghost: { background: 'transparent', text: colors.ink },
};

export function Button({
  title,
  onPress,
  variant = 'primary',
  icon,
  disabled = false,
  loading = false,
  size = 'normal',
  color,
}: {
  title: string;
  onPress(): void;
  variant?: ButtonVariant;
  icon?: IconName;
  size?: 'compact' | 'normal';
  disabled?: boolean;
  loading?: boolean;
  /** Text colour override, for ghost actions printed on a cover. */
  color?: string;
}) {
  const onTint = useContext(OnTint);
  const tone = buttonColors[onTint && variant === 'secondary' ? 'inverse' : variant];
  const text = color ?? tone.text;
  return (
    <PressScale
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={[
        s.button,
        { backgroundColor: tone.background },
        size === 'compact' && s.compactButton,
        variant === 'ghost' && s.ghostButton,
        (disabled || loading) && { opacity: 0.4 },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={text} />
      ) : (
        icon && <Icon name={icon} size={size === 'compact' ? 18 : 20} color={text} />
      )}
      <Text style={[s.buttonText, size === 'compact' && s.compactButtonText, { color: text }]}>
        {title}
      </Text>
    </PressScale>
  );
}

export function IconButton({
  icon,
  label,
  onPress,
  color = colors.ink,
  background,
  disabled = false,
  expanded,
  size = 24,
}: {
  icon: IconName;
  label: string;
  onPress(): void;
  color?: string;
  background?: string;
  disabled?: boolean;
  expanded?: boolean;
  size?: number;
}) {
  return (
    <PressScale
      to={0.88}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, ...(expanded === undefined ? {} : { expanded }) }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={4}
      style={[s.iconButton, background !== undefined && { backgroundColor: background }]}
    >
      <Icon name={icon} size={size} color={color} />
    </PressScale>
  );
}

/** A group of related content. Plain by default; `tint` lifts it onto a surface. */
export function Panel({
  children,
  tint = false,
  style,
}: {
  children: React.ReactNode;
  tint?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <OnTint.Provider value={tint}>
      <View style={[s.panel, tint && s.tint, style]}>{children}</View>
    </OnTint.Provider>
  );
}

/** A tappable list line: optional artwork, a title, supporting text and a chevron. */
export function Row({
  title,
  detail,
  icon,
  media,
  value,
  onPress,
  label,
  expanded,
  children,
}: {
  title: string;
  detail?: string;
  icon?: IconName;
  media?: React.ReactNode;
  value?: string;
  onPress(): void;
  label?: string;
  /** Turns the line into a disclosure control. */
  expanded?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label ?? title}
      accessibilityState={expanded === undefined ? undefined : { expanded }}
      onPress={onPress}
      style={({ pressed }) => [s.listRow, pressed && s.pressed]}
    >
      {media ?? (icon && <Icon name={icon} />)}
      <View style={{ flex: 1, gap: 2, minWidth: 0 }}>
        <Text style={s.rowTitle}>{title}</Text>
        {!!detail && <Text style={s.caption}>{detail}</Text>}
        {children}
      </View>
      {!!value && <Text style={s.body}>{value}</Text>}
      <Icon
        name={expanded === undefined ? 'forward' : expanded ? 'up' : 'down'}
        size={18}
        color={colors.faint}
      />
    </Pressable>
  );
}

/** One choice from a short set, in equal columns. */
export function Choices<Value extends string | number | null>({
  options,
  selected,
  onSelect,
  disabled = false,
  role = 'button',
  label,
}: {
  options: readonly { value: Value; title: string; label?: string; disabled?: boolean }[];
  selected: Value;
  onSelect(value: Value): void;
  disabled?: boolean;
  role?: 'button' | 'radio';
  label?: string;
}) {
  return (
    <View accessibilityLabel={label} style={{ flexDirection: 'row', gap: 7 }}>
      {options.map((option) => {
        const active = option.value === selected;
        const off = disabled || option.disabled;
        return (
          <PressScale
            to={0.94}
            key={String(option.value)}
            accessibilityRole={role}
            accessibilityLabel={option.label ?? option.title}
            accessibilityState={
              role === 'radio'
                ? { checked: active, disabled: off }
                : { selected: active, disabled: off }
            }
            disabled={off}
            onPress={() => onSelect(option.value)}
            style={[
              s.choice,
              active && { backgroundColor: colors.ink },
              option.disabled && { opacity: 0.4 },
            ]}
          >
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
              style={[s.choiceText, active && { color: colors.onInk }]}
            >
              {option.title}
            </Text>
          </PressScale>
        );
      })}
    </View>
  );
}

/** A single-choice line inside a form, such as a report reason. */
export function RadioRow({
  title,
  selected,
  onPress,
  disabled = false,
  media,
  label,
}: {
  title: string;
  selected: boolean;
  onPress(): void;
  disabled?: boolean;
  media?: React.ReactNode;
  label?: string;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={label ?? title}
      accessibilityState={{ selected, checked: selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.radio,
        selected && { backgroundColor: colors.surface },
        pressed && s.pressed,
      ]}
    >
      {media}
      <Text style={[s.label, { flex: 1 }]}>{title}</Text>
      <View
        style={[s.radioMark, selected && { backgroundColor: colors.ink, borderColor: colors.ink }]}
      >
        <PopWhen when={selected}>
          <Icon name="check" size={14} color={colors.onInk} />
        </PopWhen>
      </View>
    </Pressable>
  );
}

export function Field({
  label,
  hint,
  labelAction,
  hideLabel = false,
  icon,
  inputRef,
  onFocus,
  onBlur,
  ...props
}: TextInputProps & {
  label: string;
  hint?: string;
  labelAction?: React.ReactNode;
  /** Keep the label for assistive technology only, as in a search box. */
  hideLabel?: boolean;
  icon?: IconName;
  inputRef?: React.Ref<TextInput>;
}) {
  const fontsLoaded = useContext(TypographyContext);
  const onTint = useContext(OnTint);
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 8 }}>
      {(!hideLabel || labelAction) && (
        <View style={s.between}>
          {!hideLabel && <Text style={[s.label, { flexShrink: 1 }]}>{label}</Text>}
          {labelAction}
        </View>
      )}
      <View
        style={[
          s.inputFrame,
          onTint && { backgroundColor: colors.background, borderColor: colors.background },
          focused && { borderColor: colors.ink },
          props.multiline && { alignItems: 'stretch' },
        ]}
      >
        {icon && <Icon name={icon} size={20} color={colors.muted} />}
        <TextInput
          ref={inputRef}
          accessibilityLabel={label}
          placeholderTextColor={colors.faint}
          {...props}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          style={[
            s.input,
            props.multiline && { minHeight: 104, textAlignVertical: 'top' },
            props.style,
            !fontsLoaded && { fontFamily: undefined },
          ]}
        />
      </View>
      {hint && <Text style={s.caption}>{hint}</Text>}
    </View>
  );
}

/** Large borderless text entry, for the one thing a page is about. */
export function TopicInput({ style, ...props }: TextInputProps) {
  const fontsLoaded = useContext(TypographyContext);
  return (
    <TextInput
      multiline
      scrollEnabled={false}
      submitBehavior="blurAndSubmit"
      returnKeyType="done"
      accessibilityLabel="Topic"
      placeholderTextColor={colors.faint}
      selectionColor={colors.accent}
      {...props}
      style={[s.topic, style, !fontsLoaded && { fontFamily: undefined, fontWeight: '700' }]}
    />
  );
}

export function Empty({
  title,
  detail,
  action,
}: {
  title: string;
  detail: string;
  action?: React.ReactNode;
}) {
  return (
    <View style={s.empty}>
      <Text style={s.emptyTitle}>{title}</Text>
      <Text style={s.body}>{detail}</Text>
      {action && <View style={{ marginTop: 6 }}>{action}</View>}
    </View>
  );
}

export function Back({
  label = 'Back',
  onPress,
  color = colors.ink,
}: {
  label?: string;
  onPress?(): void;
  color?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress ?? (() => (router.canGoBack() ? router.back() : router.replace('/')))}
      style={({ pressed }) => [s.back, pressed && s.pressed]}
    >
      <Icon name="back" color={color} />
      <Text style={{ color, fontWeight: '700', fontSize: 16, lineHeight: 22 }}>{label}</Text>
    </Pressable>
  );
}

export const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: {
    paddingHorizontal: gutter,
    paddingTop: 10,
    paddingBottom: 32,
    gap: 26,
    maxWidth: 760,
    width: '100%',
    alignSelf: 'center',
  },
  coverHeader: { paddingBottom: 22, gap: 14 },
  sheet: {
    flexGrow: 1,
    backgroundColor: colors.background,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    paddingTop: 26,
    paddingBottom: 32,
  },
  // Below the content, so an iOS bounce never shows the cover colour.
  overscroll: {
    position: 'absolute',
    top: '100%',
    left: 0,
    right: 0,
    height: 500,
    backgroundColor: colors.background,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 44 },
  footer: { backgroundColor: colors.background },
  footerContent: {
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
    paddingHorizontal: gutter,
    paddingVertical: 10,
    gap: 8,
  },
  back: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    marginLeft: -6,
    paddingRight: 16,
  },
  eyebrow: { fontSize: 16, lineHeight: 22, fontWeight: '500', color: colors.muted },
  title: { fontFamily: fonts.display, fontSize: 31, lineHeight: 37, letterSpacing: -0.6 },
  poster: { fontFamily: fonts.poster, fontSize: 52, lineHeight: 53, ...descenderRoom(52) },
  subtitle: { fontSize: 17, lineHeight: 23, color: colors.muted },
  sectionTitle: { fontSize: 19, lineHeight: 25, fontWeight: '700' },
  body: { fontSize: 16, lineHeight: 23, color: colors.muted },
  caption: { fontSize: 14, lineHeight: 20, color: colors.muted },
  label: { fontSize: 16, lineHeight: 22, fontWeight: '700' },
  metric: { fontFamily: fonts.answer, fontSize: 44, lineHeight: 48 },
  panel: { gap: 12 },
  tint: { backgroundColor: colors.surface, borderRadius: 16, padding: 18 },
  empty: { gap: 8, paddingVertical: 10 },
  emptyTitle: { fontFamily: fonts.answer, fontSize: 30, lineHeight: 33 },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 56,
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: radius.action,
  },
  compactButton: {
    minHeight: 46,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: radius.control,
  },
  ghostButton: { paddingHorizontal: 10 },
  buttonText: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '700',
    textAlign: 'center',
    flexShrink: 1,
  },
  compactButtonText: { fontSize: 16, lineHeight: 22 },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: radius.control,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  inputFrame: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 14,
    backgroundColor: colors.surface,
    borderRadius: radius.control,
    borderWidth: 2,
    borderColor: colors.surface,
  },
  input: {
    flex: 1,
    minHeight: 46,
    paddingVertical: 11,
    fontSize: 17,
    color: colors.ink,
    fontFamily: fonts.regular,
  },
  topic: {
    minHeight: 60,
    paddingTop: 4,
    paddingBottom: 4,
    fontSize: 24,
    color: colors.ink,
    fontFamily: fonts.bold,
    textAlignVertical: 'top',
  },
  row: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  between: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  list: { borderTopWidth: 1, borderTopColor: colors.line },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 60,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  rowTitle: { fontSize: 17, lineHeight: 23, fontWeight: '700' },
  choice: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
    borderRadius: radius.control,
    backgroundColor: colors.surface,
  },
  choiceText: { fontSize: 16, lineHeight: 22, fontWeight: '700' },
  radio: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 50,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: radius.control,
  },
  radioMark: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.faint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sync: {
    minHeight: 46,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: radius.control,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  syncText: { fontSize: 15, lineHeight: 21, fontWeight: '500', flexShrink: 1 },
  divider: { height: 1, backgroundColor: colors.line },
  pressed: { opacity: 0.7 },
});
