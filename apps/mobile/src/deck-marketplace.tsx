import React, { useMemo, useState } from 'react';
import { Alert } from 'react-native';
import { router } from 'expo-router';
import { useStore } from './store';
import { useProfile } from './profile';
import { useCommunityResource } from './community-api';
import {
  marketplaceApi,
  pendingMarketplacePublication,
  publishMarketplaceDeck,
  reviewedMarketplaceSnapshot,
  type PublicationIntent,
} from './marketplace-api';
import { ApiError } from './api';
import { ActionRow, LinkRow, Note, Section, Showcase, StatusRows, ValueRow } from './form';
import {
  FormCover,
  MarketplaceToggle,
  MarketplaceUsageConsent,
  marketplaceMetrics,
  openGuidelines,
} from './marketplace-ui';
import type { SharedDeckSummary } from '@recollect/contracts';

/** Publishing a deck, and what its public copy shows. Content of a form page. */
export default function DeckMarketplace({ deckId }: { deckId: string }) {
  const { data, repository, sync } = useStore();
  const { profile } = useProfile();
  const [confirm, setConfirm] = useState(false);
  const [reviewed, setReviewed] = useState<ReturnType<typeof reviewedMarketplaceSnapshot> | null>(
    null,
  );
  const [pendingPublication, setPendingPublication] = useState<PublicationIntent | null>(null);
  const [publicationError, setPublicationError] = useState<string | null>(null);
  const [rights, setRights] = useState(false);
  const [downloadCount, setDownloadCount] = useState(false);
  const [usageStats, setUsageStats] = useState(false);
  const result = useCommunityResource('deck-marketplace:' + deckId, async (ownerId) => {
    const [mine, copies] = await Promise.all([
      marketplaceApi.mine(ownerId),
      marketplaceApi.downloads(ownerId),
    ]);
    return {
      listing: mine.listings.find((item) => item.sourceDeckId === deckId) ?? null,
      download: copies.downloads.find((item) => item.deckId === deckId) ?? null,
    };
  });
  const cardCount = data.cards.filter((card) => card.deckId === deckId).length;
  const currentReview = useMemo(() => {
    try {
      return reviewedMarketplaceSnapshot(data, deckId);
    } catch {
      return null;
    }
  }, [data.decks, data.cards, deckId]);
  const reviewChanged = confirm && !pendingPublication && reviewed?.json !== currentReview?.json;
  const listing = result.data?.listing;
  const reviewedDeck = useMemo(
    () => (reviewed ? (JSON.parse(reviewed.json) as { deck: SharedDeckSummary }).deck : null),
    [reviewed],
  );
  const copy = result.data?.download;
  async function publish() {
    if (!repository || !rights || !reviewed || reviewChanged) return;
    setPublicationError(null);
    const outcome = await result.run('publish', async (ownerId) => {
      try {
        const publication = await publishMarketplaceDeck(
          repository,
          ownerId,
          deckId,
          {
            showDownloadCount: listing?.showDownloadCount ?? downloadCount,
            showUsageStats: listing?.showUsageStats ?? usageStats,
          },
          () => sync({ throwOnError: true }),
          reviewed.json,
        );
        return { type: 'completed' as const, listing: publication };
      } catch (cause) {
        const saved = await pendingMarketplacePublication(repository, deckId).catch(() => null);
        return {
          type: 'failed' as const,
          saved,
          changed: cause instanceof ApiError && cause.code === 'publication_changed',
          message: cause instanceof Error ? cause.message : 'Could not publish. Try again.',
        };
      }
    });
    if (!outcome) return;
    if (outcome.type === 'failed') {
      setPendingPublication(outcome.saved?.attempted ? outcome.saved : null);
      if (outcome.changed) setRights(false);
      setPublicationError(outcome.message);
    } else {
      setConfirm(false);
      setRights(false);
      setPendingPublication(null);
      await result.refresh();
    }
  }
  async function beginPublication() {
    if (!currentReview || !repository) return;
    const preparation = await result.run('prepare', async (ownerId) => {
      if (repository.ownerId !== ownerId) throw new Error('The signed-in account changed.');
      return { saved: await pendingMarketplacePublication(repository, deckId) };
    });
    if (!preparation) return;
    setPendingPublication(preparation.saved?.attempted ? preparation.saved : null);
    setReviewed(currentReview);
    setConfirm(true);
    setRights(false);
    setPublicationError(null);
  }
  async function settings(change: {
    isPublished?: boolean;
    showDownloadCount?: boolean;
    showUsageStats?: boolean;
  }) {
    if (!listing) return;
    const changed = await result.run('settings', (ownerId) =>
      marketplaceApi.settings(ownerId, listing.id, change),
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
      'It will disappear from the marketplace. Existing downloaded copies stay in people’s libraries. You can publish this same snapshot again at any time.',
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
  async function contribution(enabled: boolean) {
    if (!copy) return;
    const changed = await result.run('usage', (ownerId) =>
      marketplaceApi.usage(ownerId, copy.listingId, enabled),
    );
    if (changed) await result.refresh();
  }
  const failure = (
    <StatusRows
      loading={result.loading}
      error={publicationError ?? result.error}
      retry={() => {
        setPublicationError(null);
        void result.refresh();
      }}
    />
  );
  if (confirm)
    return (
      <>
        {failure}
        {!!reviewedDeck && !pendingPublication && (
          <Showcase>
            <FormCover deck={reviewedDeck} />
          </Showcase>
        )}
        <Section
          title={listing ? 'Update your public copy?' : 'Share beyond your circle?'}
          footer="Your display name, deck name, description, deck image, and every card’s question, answer, hint, explanation, and tags will be visible to all signed-in users. The cover in this snapshot becomes visible in the marketplace and is included in new downloaded copies. Review them for personal information and accuracy. Downloads become independent copies that you cannot recall."
        >
          <ValueRow
            title={pendingPublication?.reviewedName ?? reviewed?.name ?? ''}
            value={(pendingPublication?.reviewedCardCount ?? reviewed?.cardCount) + ' cards'}
          />
          <ValueRow title="Published as" value={profile.name} />
        </Section>
        {reviewChanged && (
          <Section>
            <Note tone="danger">
              This deck changed while you were reviewing it. Check the current cards before
              publishing.
            </Note>
            <ActionRow
              title="Review latest cards"
              disabled={!!result.busy || !currentReview}
              onPress={() => void beginPublication()}
            />
          </Section>
        )}
        {!!pendingPublication && (
          <Section>
            <Note>
              {'A previous publication response was interrupted. Retry the saved snapshot first; current edits will not be published. Its saved download count is ' +
                (pendingPublication.showDownloadCount ? 'visible' : 'hidden') +
                ' and practice trends are ' +
                (pendingPublication.showUsageStats ? 'visible when eligible' : 'hidden') +
                '. You can change those settings after recovering the publication. Its saved cover may differ from your current private deck image.'}
            </Note>
          </Section>
        )}
        {!listing && (
          <>
            <MarketplaceToggle
              title="Show download count"
              detail="Off by default. You can change this later."
              value={pendingPublication?.showDownloadCount ?? downloadCount}
              disabled={!!result.busy || !!pendingPublication}
              onChange={setDownloadCount}
            />
            <MarketplaceToggle
              title="Show aggregate practice activity"
              detail="Off by default. Only broad, opted-in trends with at least 5 contributing learners can appear."
              value={pendingPublication?.showUsageStats ?? usageStats}
              disabled={!!result.busy || !!pendingPublication}
              onChange={setUsageStats}
            />
          </>
        )}
        <MarketplaceToggle
          title="I have the rights to share this deck and image"
          detail="I have reviewed the cards and image and agree to the community guidelines. I have permission to publish this material, including the cover image."
          value={rights}
          disabled={!!result.busy}
          onChange={setRights}
        />
        <Section
          footer={
            !!listing &&
            'This creates a new version for future downloads. Existing copies will not change. If a previous publish response was lost, retrying first recovers that saved publication.'
          }
        >
          <ActionRow title="Community guidelines" icon="external" onPress={openGuidelines} />
          <ActionRow
            title={
              pendingPublication
                ? 'Retry saved publication'
                : listing
                  ? 'Publish current changes'
                  : 'Publish public copy'
            }
            strong
            disabled={!rights || !!result.busy || reviewChanged}
            loading={result.busy === 'publish'}
            onPress={() => void publish()}
          />
          <ActionRow
            title="Cancel publication"
            disabled={!!result.busy}
            onPress={() => setConfirm(false)}
          />
        </Section>
      </>
    );
  return (
    <>
      {failure}
      {!!copy && (
        <>
          <Section footer="This is your independent copy. Later publisher changes do not replace your cards.">
            <LinkRow
              title="Original publication"
              icon="download"
              value={'v' + copy.version}
              label="View original publication"
              onPress={() =>
                router.push({ pathname: '/marketplace/[id]', params: { id: copy.listingId } })
              }
            />
          </Section>
          <MarketplaceUsageConsent
            enabled={copy.contributeUsage}
            disabled={!!result.busy}
            onChange={(enabled) => void contribution(enabled)}
          />
        </>
      )}
      {!!listing && (
        <>
          <MarketplaceToggle
            title="Published in marketplace"
            detail="Edits in this deck stay private until you update the published copy. This saved public snapshot stays published until you unpublish it, even if you delete your original deck. Existing downloads remain independent copies. Turning it on restores the last published snapshot."
            value={listing.isPublished}
            disabled={!!result.busy}
            onChange={visibility}
          />
          <MarketplaceToggle
            title="Show download count"
            detail="Make this deck’s unique download count visible in the marketplace. You can hide it at any time."
            value={listing.showDownloadCount}
            disabled={!!result.busy}
            onChange={(enabled) => void settings({ showDownloadCount: enabled })}
          />
          <MarketplaceToggle
            title="Show aggregate practice activity"
            detail="Show broad trends from consenting learners over the last 30 days, once at least 5 qualify. Individual progress is never public. You can hide these trends at any time."
            value={listing.showUsageStats}
            disabled={!!result.busy}
            onChange={(enabled) => void settings({ showUsageStats: enabled })}
          />
          <Section>
            <ValueRow
              title="Published"
              value={'v' + listing.version + ', ' + listing.cardCount + ' cards'}
            />
            {marketplaceMetrics(listing).map((metric) => (
              <ValueRow key={metric.title} {...metric} />
            ))}
            {listing.showUsageStats && listing.usageStats === null && (
              <Note tone="quiet">
                Practice trends are not available yet. At least 5 eligible contributing learners are
                required.
              </Note>
            )}
            <LinkRow
              title="Preview publication"
              icon="external"
              onPress={() =>
                router.push({ pathname: '/marketplace/[id]', params: { id: listing.id } })
              }
            />
            <ActionRow
              title="Update published copy"
              icon="sync"
              disabled={!!result.busy || !cardCount}
              onPress={() => void beginPublication()}
            />
          </Section>
        </>
      )}
      {!!result.data && !listing && (
        <Section
          footer={
            cardCount
              ? 'Publish a snapshot of this deck so other people can download their own copy. Your private edits, deck image changes and review history are never published automatically.'
              : 'Add at least one card before publishing.'
          }
        >
          <ActionRow
            title="Publish this deck…"
            icon="external"
            disabled={!cardCount || !!result.busy}
            onPress={() => void beginPublication()}
          />
        </Section>
      )}
    </>
  );
}
