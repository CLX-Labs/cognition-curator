import React from 'react';
import { Image, ScrollView, StyleSheet, View } from 'react-native';
import { Alert } from '../../src/alert';
import { router, useLocalSearchParams } from 'expo-router';
import { useStore } from '../../src/store';
import { useCommunityResource } from '../../src/community-api';
import { downloadMarketplaceDeck, marketplaceApi } from '../../src/marketplace-api';
import {
  FormCover,
  MarketplaceFeedback,
  MarketplaceToggle,
  marketplaceMetrics,
  openGuidelines,
  useMarketplaceSafety,
} from '../../src/marketplace-ui';
import { gutter } from '../../src/brand';
import { plural } from '../../src/forecast';
import { FormScreen, LinkRow, Section, Showcase, StatusRows, ValueRow } from '../../src/form';
import type { MenuGroup } from '../../src/header';
import { coverFor } from '../../src/covers';
import { CoverArt, useDeckPhoto } from '../../src/deck-cover';
import { Button, Screen, Text } from '../../src/ui';
import { useSharedStyles } from '../../src/shared-styles';
import { createStyles } from '../../src/theme';

export default function MarketplaceDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <MarketplaceDetailForAccount key={id} id={id} />;
}
function MarketplaceDetailForAccount({ id }: { id: string }) {
  const s = useSharedStyles();
  const styles = useStyles();
  const { data, repository, sync, refresh } = useStore();
  const result = useCommunityResource('marketplace-detail:' + id, (ownerId) =>
    marketplaceApi.detail(ownerId, id),
  );
  const listing = result.data?.listing;
  const safety = useMarketplaceSafety(listing);
  const cover = listing && coverFor({ id, ...listing.deck });
  const { photo, onError } = useDeckPhoto(listing?.deck.imageDataUrl);
  const owned = listing?.publisher.id === result.ownerId;
  const original =
    listing?.sourceDeckId && data.decks.find((deck) => deck.id === listing.sourceDeckId);
  const localCopy =
    listing?.download && data.decks.find((deck) => deck.id === listing.download!.deckId);
  async function download() {
    if (!repository) return;
    const receipt = await result.run('download', (ownerId) =>
      downloadMarketplaceDeck(repository, ownerId, id, sync, refresh),
    );
    if (receipt)
      router.push({ pathname: '/decks/[id]', params: { id: receipt.deckId, arrived: 'true' } });
  }
  async function settings(change: {
    isPublished?: boolean;
    showDownloadCount?: boolean;
    showUsageStats?: boolean;
  }) {
    const changed = await result.run('settings', (ownerId) =>
      marketplaceApi.settings(ownerId, id, change),
    );
    if (changed) await result.refresh();
  }
  function visibility(enabled: boolean) {
    if (enabled) {
      void settings({ isPublished: true });
      return;
    }
    Alert.alert(
      'Unpublish this deck?',
      'It will disappear from the marketplace. Existing downloaded copies stay in people’s libraries. You can restore this published snapshot later.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Unpublish',
          style: 'destructive',
          onPress: () => void settings({ isPublished: false }),
        },
      ],
    );
  }
  const menu: MenuGroup[] = listing
    ? [
        {
          items: [
            ...(listing.download
              ? [
                  {
                    title: 'Practice privacy',
                    icon: 'sliders' as const,
                    onPress: () => router.push('/marketplace/downloads'),
                  },
                ]
              : []),
            { title: 'Community guidelines', icon: 'info', onPress: openGuidelines },
          ],
        },
        ...(owned
          ? []
          : [
              {
                items: [
                  { title: 'Report this deck', icon: 'alert' as const, onPress: safety.report },
                  {
                    title: 'Block ' + listing.publisher.name,
                    icon: 'close' as const,
                    destructive: true,
                    onPress: safety.block,
                  },
                ],
              },
            ]),
      ]
    : [];
  if (listing && owned)
    return (
      <FormScreen
        title="Your publication"
        right={[{ label: 'More', icon: 'more', menu }]}
        refresh={result.refresh}
      >
        <Showcase>
          <FormCover deck={{ id, ...listing.deck }} />
        </Showcase>
        <StatusRows
          loading={result.loading}
          error={result.error}
          retry={() => void result.refresh()}
        />
        <MarketplaceToggle
          title="Published in marketplace"
          detail="This public snapshot stays available until you unpublish it, even if you edit or delete the original deck. Turn this off to remove the listing. Turning it on restores this saved snapshot; existing downloaded copies remain independent. Your private review history stays private."
          value={listing.isPublished}
          disabled={!!result.busy}
          onChange={visibility}
        />
        <MarketplaceToggle
          title="Show download count"
          detail="You can show or hide this unique download count at any time."
          value={listing.showDownloadCount}
          disabled={!!result.busy}
          onChange={(enabled) => void settings({ showDownloadCount: enabled })}
        />
        <MarketplaceToggle
          title="Show aggregate practice activity"
          detail="Only broad trends from at least 5 eligible consenting learners over the last 30 days can appear. Individual progress stays private."
          value={listing.showUsageStats}
          disabled={!!result.busy}
          onChange={(enabled) => void settings({ showUsageStats: enabled })}
        />
        <Section
          footer={
            !original &&
            'Your original deck is not on this device. You can still control this publication here.'
          }
        >
          <ValueRow title="Version" value={String(listing.version)} />
          <ValueRow title="Cards" value={String(listing.cardCount)} />
          {marketplaceMetrics(listing).map((metric) => (
            <ValueRow key={metric.title} {...metric} />
          ))}
          {original && (
            <LinkRow
              title="Update published copy"
              icon="sync"
              onPress={() =>
                router.push({ pathname: '/decks/publish', params: { id: original.id } })
              }
            />
          )}
        </Section>
      </FormScreen>
    );
  const metrics = listing ? marketplaceMetrics(listing) : [];
  return (
    <Screen
      name={listing?.deck.name}
      cover={cover?.palette}
      right={listing ? [{ label: 'Deck options', icon: 'more', menu }] : undefined}
      art={
        listing &&
        cover && (
          <View style={{ gap: 10 }}>
            <Text style={[s.poster, { color: cover.palette.text }]}>{listing.deck.name}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 16 }}>
              <Text style={[s.label, { flex: 1, color: cover.palette.text }]}>
                {plural(listing.cardCount, 'card')} · {listing.publisher.name}
              </Text>
              {photo ? (
                <Image
                  source={{ uri: photo }}
                  accessible={false}
                  onError={onError}
                  style={{ width: 150, height: 100, borderRadius: 10 }}
                />
              ) : (
                <CoverArt cover={cover} width={150} />
              )}
            </View>
          </View>
        )
      }
      footer={
        !listing ? undefined : localCopy ? (
          <Button
            title="Open your copy"
            icon="library"
            onPress={() => router.push({ pathname: '/decks/[id]', params: { id: localCopy.id } })}
          />
        ) : (
          <Button
            title={listing.download ? 'Sync downloaded copy' : 'Download deck'}
            icon="download"
            disabled={!!result.busy}
            loading={result.busy === 'download'}
            onPress={() => void download()}
          />
        )
      }
    >
      <MarketplaceFeedback
        loading={result.loading}
        error={result.error ?? safety.error}
        retry={() => void result.refresh()}
      />
      {!!listing && (
        <>
          {!!listing.deck.description && (
            <Text numberOfLines={3} style={s.body}>
              {listing.deck.description}
            </Text>
          )}
          {metrics.length > 0 && (
            <Text style={s.caption}>
              {metrics.map((metric) => metric.title + ': ' + metric.value).join(' · ')}
            </Text>
          )}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            decelerationRate="fast"
            snapToInterval={PREVIEW + 12}
            style={{ marginHorizontal: -gutter }}
            contentContainerStyle={{ gap: 12, paddingHorizontal: gutter }}
          >
            {result.data?.cards.map((card, index) => (
              <View key={index} style={styles.preview}>
                <Text style={s.sectionTitle}>{card.front}</Text>
                <Text style={s.body}>{card.back}</Text>
                {!!card.hint && <Text style={s.caption}>Hint: {card.hint}</Text>}
                {card.aiGenerated && (
                  <Text style={s.caption}>AI assisted · check important details</Text>
                )}
              </View>
            ))}
          </ScrollView>
          <Text style={[s.caption, { textAlign: 'center' }]}>
            {listing.download && listing.download.version < listing.version
              ? 'This publication has newer cards; your copy stays unchanged.'
              : 'An independent copy, yours to change. Later publisher changes do not update it. Practice contribution starts off.'}
          </Text>
        </>
      )}
    </Screen>
  );
}

const PREVIEW = 270;
const useStyles = createStyles((colors) => ({
  preview: {
    width: PREVIEW,
    minHeight: 180,
    gap: 10,
    padding: 18,
    borderRadius: 18,
    backgroundColor: colors.surface,
  },
}));
