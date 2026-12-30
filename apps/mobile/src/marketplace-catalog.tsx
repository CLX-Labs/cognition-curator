import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import type { MarketplaceListing } from '@recollect/contracts';
import { useCommunityResource } from './community-api';
import { marketplaceApi } from './marketplace-api';
import {
  MarketplaceFeedback,
  MarketplaceGuidelines,
  MarketplaceListingCard,
} from './marketplace-ui';
import { Button, Choices, Empty, Field, Row, Text, s } from './ui';

/** Browse and search published decks, or manage your own. */
export default function MarketplaceCatalog() {
  const [search, setSearch] = useState('');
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
  return (
    <>
      <Choices
        options={[
          { value: 'all', title: 'Browse decks' },
          { value: 'mine', title: 'My publications' },
        ]}
        selected={mine ? 'mine' : 'all'}
        disabled={!!result.busy}
        onSelect={(value) => setMine(value === 'mine')}
      />
      {!mine && (
        <View style={[s.row, { gap: 8 }]}>
          <View style={{ flex: 1 }}>
            <Field
              label="Find something to learn"
              hideLabel
              icon="search"
              placeholder="Name or subject"
              value={search}
              onChangeText={setSearch}
              returnKeyType="search"
              autoCorrect={false}
              maxLength={100}
              onSubmitEditing={() => setQuery(search.trim())}
            />
          </View>
          <Button
            title="Search"
            size="compact"
            variant="secondary"
            disabled={!!result.busy}
            onPress={() => setQuery(search.trim())}
          />
        </View>
      )}
      {mine && (
        <Text style={s.body}>
          Publish from a deck in your library. Changes stay private until you explicitly update its
          published copy.
        </Text>
      )}
      <MarketplaceFeedback
        loading={result.loading}
        error={result.error}
        retry={() => void result.refresh()}
      />
      {!!listings.length && (
        <View style={s.list}>
          {listings.map((listing) => (
            <MarketplaceListingCard key={listing.id} listing={listing} />
          ))}
        </View>
      )}
      {!!result.data && !listings.length && !result.loading && (
        <Empty
          title={mine ? 'Nothing published yet' : query ? 'No decks found' : 'Nothing here yet'}
          detail={
            mine
              ? 'Open a deck’s options and choose Marketplace to publish a copy.'
              : query
                ? 'Try a broader subject or another search.'
                : 'Community decks will appear here as people publish them.'
          }
        />
      )}
      {!!cursor && (
        <Button
          title="More decks"
          variant="secondary"
          size="compact"
          disabled={!!result.busy}
          loading={result.busy === 'more'}
          onPress={() => void nextPage()}
        />
      )}
      <View style={s.list}>
        <Row
          icon="download"
          title="Downloads & practice privacy"
          detail="Choose what your practice contributes."
          onPress={() => router.push('/marketplace/downloads')}
        />
        <Row
          icon="sync"
          title="Refresh"
          onPress={() => {
            if (!result.busy && !result.loading) void result.refresh();
          }}
        />
      </View>
      <MarketplaceGuidelines />
    </>
  );
}
