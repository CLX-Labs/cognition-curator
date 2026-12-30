import React from 'react';
import { ActivityIndicator, Linking, View } from 'react-native';
import { router } from 'expo-router';
import type { MarketplaceListing } from '@recollect/contracts';
import { DeckCover } from './deck-cover';
import { plural } from './forecast';
import { Section, ToggleRow } from './form';
import { marketplaceApi } from './marketplace-api';
import { ShelfDeck } from './shelf';
import { useCommunityResource } from './community-api';
import { Button, Text, reportError } from './ui';
import { useSharedStyles } from './shared-styles';
import { useColors } from './theme';
import { Alert } from './alert';

export function openGuidelines() {
  void Linking.openURL('https://recollect-ai.netlify.app/community-guidelines/').catch(reportError);
}

export function MarketplaceFeedback({
  loading,
  error,
  retry,
}: {
  loading: boolean;
  error: string | null;
  retry(): void;
}) {
  const colors = useColors();
  const s = useSharedStyles();
  if (error)
    return (
      <View style={{ gap: 10 }}>
        <Text accessibilityRole="alert" style={[s.body, { color: colors.danger }]}>
          {error}
        </Text>
        <Button title="Try again" icon="sync" variant="secondary" onPress={retry} />
      </View>
    );
  return loading ? <ActivityIndicator color={colors.ink} style={{ paddingVertical: 24 }} /> : null;
}

/** A switch with the wording that explains it. */
export function MarketplaceToggle({
  title,
  detail,
  value,
  disabled,
  onChange,
}: {
  title: string;
  detail: string;
  value: boolean;
  disabled?: boolean;
  onChange(enabled: boolean): void;
}) {
  return (
    <Section footer={detail}>
      <ToggleRow title={title} value={value} disabled={disabled} onChange={onChange} />
    </Section>
  );
}

/** Only what the publisher chose to show. */
export function marketplaceMetrics(listing: MarketplaceListing) {
  const usage = listing.showUsageStats ? listing.usageStats : null;
  return [
    ...(listing.showDownloadCount && listing.downloadCount !== null
      ? [{ title: 'Downloads', value: String(listing.downloadCount) }]
      : []),
    ...(usage
      ? [
          { title: 'Learners, last 30 days', value: usage.learnerBand },
          { title: 'Reviews, last 30 days', value: usage.reviewBand },
          {
            title: 'Recall',
            value:
              usage.recallBand === 'mostly_remembered'
                ? 'Mostly remembered'
                : usage.recallBand === 'mostly_not_sure'
                  ? 'Mostly unsure'
                  : 'Mixed recall',
          },
        ]
      : []),
  ];
}

export function MarketplaceListingCard({
  listing,
  width,
}: {
  listing: MarketplaceListing;
  width: number;
}) {
  const s = useSharedStyles();
  const { download } = listing;
  return (
    <View style={{ width, gap: 8 }}>
      <ShelfDeck
        deck={{ id: listing.id, ...listing.deck }}
        width={width}
        mark={!listing.isPublished ? { icon: 'pause' } : download ? { icon: 'check' } : undefined}
        label={[
          'Preview ' + listing.deck.name,
          'by ' + listing.publisher.name,
          plural(listing.cardCount, 'card'),
          download && 'in your library, version ' + download.version,
          download && download.version < listing.version && 'newer publication available',
          !listing.isPublished && 'unpublished, visible only to you',
        ]
          .filter(Boolean)
          .join(', ')}
        onPress={() => router.push({ pathname: '/marketplace/[id]', params: { id: listing.id } })}
      />
      <Text accessible={false} numberOfLines={1} style={s.caption}>
        {listing.publisher.name} · {listing.cardCount}
      </Text>
    </View>
  );
}

/** Report or block a publisher, for the preview's menu. */
export function useMarketplaceSafety(listing: MarketplaceListing | undefined) {
  const action = useCommunityResource(
    'marketplace-safety:' + (listing?.id ?? ''),
    async () => true,
    false,
  );
  function report() {
    if (listing)
      router.push({
        pathname: '/report',
        params: { listingId: listing.id, name: listing.deck.name },
      });
  }
  function block() {
    if (!listing) return;
    Alert.alert(
      'Block ' + listing.publisher.name + '?',
      'Their marketplace decks will disappear for you, and your aggregate practice contribution to them will stop. Existing downloaded copies stay in your library. This also ends any friendship and shared recall access between you.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Block publisher',
          style: 'destructive',
          onPress: () =>
            void action
              .run('block', (ownerId) => marketplaceApi.block(ownerId, listing.id))
              .then((done) => {
                if (done) router.dismissTo({ pathname: '/decks', params: { side: 'discover' } });
              }),
        },
      ],
    );
  }
  return { report, block, error: action.error };
}

export function MarketplaceUsageConsent({
  enabled,
  disabled,
  onChange,
}: {
  enabled: boolean;
  disabled?: boolean;
  onChange(value: boolean): void;
}) {
  return (
    <MarketplaceToggle
      title="Contribute my practice activity"
      value={enabled}
      disabled={disabled}
      onChange={onChange}
      detail="Include my reviews of these downloaded cards in broad marketplace trends. Results appear only with at least 5 contributing learners, and only if the publisher shows usage. Your name, answers, and individual history are never shown here. Turning this off removes your past and future contribution."
    />
  );
}

/** A cover on a form page. */
export function FormCover({
  deck,
  width = 150,
}: {
  deck: React.ComponentProps<typeof DeckCover>['deck'];
  width?: number;
}) {
  return (
    <View style={{ borderRadius: 10, boxShadow: '0 10px 24px rgba(17, 17, 17, 0.16)' }}>
      <DeckCover deck={deck} width={width} />
    </View>
  );
}
