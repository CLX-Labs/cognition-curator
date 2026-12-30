import React, { useState } from 'react';
import {
  Alert,
  Platform,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  TextInput,
  View,
  useColorScheme,
  type TextInputProps,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useStore } from './store';
import { colors, fonts, gutter, radius } from './brand';
import { isDeep, type CoverPalette } from './covers';
import { Header, type HeaderAction, type HeaderSearch } from './header';
import { Icon } from './icon';
import { PressScale } from './motion';
import { descenderRoom } from './poster-type';
import { Text } from './text';

export { colors, fonts } from './brand';
export { Text } from './text';
export { Button, Choices, IconButton, MenuButton } from './controls';

export function reportError(error: unknown) {
  Alert.alert('Could not finish', error instanceof Error ? error.message : 'Please try again.');
}

/** A small pill when the library needs attention or is offline. Silent otherwise. */
export function SyncNotice() {
  const { data, syncState, sync } = useStore();
  const issues = data.issues.length;
  if (!issues && syncState !== 'offline') return null;
  return (
    <PressScale
      accessibilityRole="button"
      accessibilityLabel={
        issues ? issues + ' changes need attention' : 'Offline. Your library is available. Sync now'
      }
      style={s.notice}
      onPress={() => (issues ? router.navigate('/profile/issues') : void sync())}
    >
      <Icon name={issues ? 'alert' : 'offline'} size={16} />
      <Text style={s.noticeText}>{issues ? issues + ' to resolve' : 'Offline'}</Text>
    </PressScale>
  );
}

/**
 * The page frame: a system navigation bar over content. Lists scroll. Pages
 * marked `fixed` are one composition, sized to the space between the bars.
 * With `cover`, the bar and `art` sit on a deck's colour above the page's sheet.
 */
export function Screen({
  children,
  title,
  name,
  large = false,
  left,
  right,
  avatar,
  search,
  refresh,
  footer,
  fixed = false,
  cover,
  art,
  back,
  gesture,
}: {
  children?: React.ReactNode;
  title?: string;
  name?: string;
  large?: boolean;
  left?: HeaderAction[];
  right?: HeaderAction[];
  avatar?: React.ReactElement;
  search?: HeaderSearch;
  /** Pull to refresh. */
  refresh?: { busy: boolean; run(): void };
  footer?: React.ReactNode;
  fixed?: boolean;
  cover?: CoverPalette;
  art?: React.ReactNode;
  back?: boolean;
  gesture?: boolean;
}) {
  const dark = useColorScheme() === 'dark';
  // In the dark the bar's symbols are white, which a pale deck cannot carry. They are
  // ink over its colour, and the system's once the page has scrolled up behind them.
  const inked = dark && !fixed && !!cover && !isDeep(cover);
  const insets = useSafeAreaInsets();
  const [artHeight, setArtHeight] = useState(0);
  const [scrolled, setScrolled] = useState(false);
  const header = (
    <>
      <StatusBar barStyle={(cover ? isDeep(cover) : dark) ? 'light-content' : 'dark-content'} />
      <Header
        title={title}
        name={name}
        large={large}
        tint={cover?.text}
        symbolTint={inked ? (scrolled ? null : cover.text) : undefined}
        background={fixed ? (cover?.ground ?? colors.background) : undefined}
        left={left}
        right={right}
        avatar={avatar}
        search={search}
        back={back}
        gesture={gesture}
      />
    </>
  );
  if (fixed)
    return (
      <SafeAreaView
        edges={['bottom', 'left', 'right']}
        style={[s.safe, cover && { backgroundColor: cover.ground }]}
      >
        {header}
        <View style={s.fixed}>{children}</View>
        {footer && <View style={s.footer}>{footer}</View>}
      </SafeAreaView>
    );
  return (
    <View style={s.safe}>
      {/* Behind the bar and the pull above the content. The page's own again by the bottom edge. */}
      {cover && <View style={[s.backdrop, { backgroundColor: cover.ground }]} />}
      {header}
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={cover ? { flexGrow: 1 } : s.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        scrollEventThrottle={32}
        onScroll={
          inked
            ? ({ nativeEvent }) =>
                setScrolled(artHeight - nativeEvent.contentOffset.y < insets.top + BAR_MIDDLE)
            : undefined
        }
        refreshControl={
          refresh && (
            <RefreshControl
              refreshing={refresh.busy}
              onRefresh={refresh.run}
              tintColor={cover?.text}
            />
          )
        }
      >
        {cover ? (
          <>
            <View
              onLayout={({ nativeEvent }) => setArtHeight(nativeEvent.layout.height)}
              style={[s.art, { backgroundColor: cover.ground }]}
            >
              {art}
            </View>
            {/* The cover shows through the sheet's round corners, wherever it is scrolled. */}
            <View style={[s.corners, { backgroundColor: cover.ground }]} />
            <View style={s.sheet}>
              <View style={[s.content, { paddingTop: 0 }]}>{children}</View>
              {Platform.OS === 'ios' && <View pointerEvents="none" style={s.overscroll} />}
            </View>
          </>
        ) : (
          children
        )}
      </ScrollView>
      {footer && (
        <SafeAreaView edges={['bottom']} style={s.bar}>
          <View style={s.footer}>{footer}</View>
        </SafeAreaView>
      )}
    </View>
  );
}

/** From the safe area to the middle of the navigation bar's buttons. */
const BAR_MIDDLE = 22;

/** A labelled text box for sheets. Form screens use form.tsx. */
export function Field({ label, style, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.caption}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.faint}
        {...props}
        style={[s.input, props.multiline && { minHeight: 88, textAlignVertical: 'top' }, style]}
      />
    </View>
  );
}

/** One visual, a few words and what to do about it. */
export function Empty({
  title,
  detail,
  art,
  action,
}: {
  title: string;
  detail?: string;
  art?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <View style={s.empty}>
      {art}
      <Text accessibilityRole="header" style={s.emptyTitle}>
        {title}
      </Text>
      {!!detail && <Text style={[s.body, { textAlign: 'center' }]}>{detail}</Text>}
      {action && <View style={{ marginTop: 8, alignSelf: 'stretch' }}>{action}</View>}
    </View>
  );
}

export const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: {
    paddingHorizontal: gutter,
    paddingTop: 8,
    paddingBottom: 32,
    gap: 22,
    maxWidth: 760,
    width: '100%',
    alignSelf: 'center',
  },
  fixed: {
    flex: 1,
    minHeight: 0,
    paddingHorizontal: gutter,
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
  },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, height: '55%' },
  art: { paddingHorizontal: gutter, paddingBottom: 20 },
  corners: { height: 40, marginBottom: -40 },
  sheet: {
    flexGrow: 1,
    backgroundColor: colors.background,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    paddingTop: 20,
  },
  // Below the content, so an iOS bounce never shows the cover colour.
  overscroll: {
    position: 'absolute',
    top: '100%',
    left: 0,
    right: 0,
    height: 800,
    backgroundColor: colors.background,
  },
  bar: { backgroundColor: colors.background },
  footer: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    paddingHorizontal: gutter,
    paddingVertical: 10,
    gap: 6,
  },
  poster: { fontFamily: fonts.poster, fontSize: 52, lineHeight: 53, ...descenderRoom(52) },
  sectionTitle: { fontSize: 20, lineHeight: 25, fontWeight: '700' },
  body: { fontSize: 17, lineHeight: 22, color: colors.muted },
  caption: { fontSize: 13, lineHeight: 18, color: colors.muted },
  label: { fontSize: 17, lineHeight: 22, fontWeight: '600' },
  metric: { fontFamily: fonts.answer, fontSize: 40, lineHeight: 44 },
  empty: { alignItems: 'center', gap: 8, paddingVertical: 24 },
  emptyTitle: {
    fontFamily: fonts.answer,
    fontSize: 28,
    lineHeight: 32,
    textAlign: 'center',
  },
  input: {
    minHeight: 48,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: radius.control,
    backgroundColor: colors.surface,
    fontSize: 17,
    color: colors.ink,
  },
  row: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  between: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 56,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.bar,
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: 6,
    paddingHorizontal: 12,
    minHeight: 32,
    borderRadius: 16,
    backgroundColor: colors.surface,
  },
  noticeText: { fontSize: 14, lineHeight: 18, fontWeight: '600' },
  pressed: { opacity: 0.6 },
});
