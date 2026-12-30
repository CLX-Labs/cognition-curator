import React, { useState } from 'react';
import { RefreshControl, ScrollView, StatusBar, View, useColorScheme } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { isDeep, type CoverPalette } from './covers';
import { Header, type HeaderAction, type HeaderSearch } from './header';
import { useSharedStyles } from './shared-styles';
import { systemColors as colors } from './theme';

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
  const s = useSharedStyles();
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
              <View pointerEvents="none" style={s.overscroll} />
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
