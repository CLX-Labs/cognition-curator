import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import type { MarketplaceListing } from '@recollect/contracts';
import { useCommunityResource } from './community-api';
import { marketplaceApi } from './marketplace-api';
import { Icon } from './icon';
import { MarketplaceFeedback, MarketplaceListingCard, openGuidelines } from './marketplace-ui';
import { CoverGrid } from './shelf';
import { Button, Empty, MenuButton } from './ui';
import { useSharedStyles } from './shared-styles';
import { useColors } from './theme';

/** Browse and search published decks, or manage your own. */
export default function MarketplaceCatalog({
  search,
  revision = 0,
}: {
  search: string;
  /** Changes when the page is pulled to refresh. */
  revision?: number;
}) {
  const colors = useColors();
  const s = useSharedStyles();
  const [query, setQuery] = useState('');
  const [mine, setMine] = useState(false);
  const result = useCommunityResource('marketplace:' + mine + ':' + query, (ownerId) =>
    mine
      ? marketplaceApi.mine(ownerId).then((data) => ({ ...data, nextCursor: null }))
      : marketplaceApi.catalog(ownerId, query),
  );
  const identity = result.ownerId + ':' + mine + ':' + query;
  const [more, setMore] = useState<{
    identity: string;
    listings: MarketplaceListing[];
    cursor: string | null;
  } | null>(null);
  // A fresh first page replaces pagination; search and account changes cannot reuse old results.
  useEffect(() => {
    setMore(null);
  }, [result.data, identity]);
  const extra = more?.identity === identity ? more : null;
  const listings = [...(result.data?.listings ?? []), ...(extra?.listings ?? [])].filter(
    (listing, index, all) => all.findIndex((item) => item.id === listing.id) === index,
  );
  const cursor = extra ? extra.cursor : result.data?.nextCursor;
  async function nextPage() {
    if (!cursor || mine) return;
    const page = await result.run('more', (ownerId) =>
      marketplaceApi.catalog(ownerId, query, cursor),
    );
    if (page)
      setMore((previous) => ({
        identity,
        listings: [...(previous?.identity === identity ? previous.listings : []), ...page.listings],
        cursor: page.nextCursor,
      }));
  }
  // Searching waits for a pause in typing; pulling the page down asks again.
  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), search ? 350 : 0);
    return () => clearTimeout(timer);
  }, [search]);
  const asked = useRef(revision);
  useEffect(() => {
    if (asked.current === revision) return;
    asked.current = revision;
    void result.refresh();
  }, [revision]);
  return (
    <>
      <View style={[s.between, { justifyContent: 'flex-end' }]}>
        <MenuButton
          title={mine ? 'Published' : 'Everyone'}
          icon={mine ? 'share' : 'external'}
          label={mine ? 'Showing my publications' : 'Showing all published decks'}
          disabled={!!result.busy}
          items={[
            { title: 'Everyone’s decks', selected: !mine, onPress: () => setMine(false) },
            { title: 'My publications', selected: mine, onPress: () => setMine(true) },
          ]}
        />
        <MenuButton
          icon="more"
          size={36}
          label="Marketplace options"
          items={[
            {
              title: 'Downloads & practice privacy',
              icon: 'download',
              onPress: () => router.push('/marketplace/downloads'),
            },
            { title: 'Community guidelines', icon: 'info', onPress: openGuidelines },
          ]}
        />
      </View>
      <MarketplaceFeedback
        loading={result.loading}
        error={result.error}
        retry={() => void result.refresh()}
      />
      <CoverGrid
        items={listings}
        render={(listing, width) => (
          <MarketplaceListingCard key={listing.id} listing={listing} width={width} />
        )}
      />
      {!!result.data && !listings.length && !result.loading && (
        <Empty
          title={mine ? 'Nothing published yet' : query ? 'No decks found' : 'Nothing here yet'}
          detail={mine ? 'Publish from any deck’s menu.' : undefined}
          art={<Icon name="external" size={56} color={colors.bar} />}
        />
      )}
      {!!cursor && (
        <Button
          title="More decks"
          variant="secondary"
          disabled={!!result.busy}
          loading={result.busy === 'more'}
          onPress={() => void nextPage()}
        />
      )}
    </>
  );
}
