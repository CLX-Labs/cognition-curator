import React from 'react';
import { router } from 'expo-router';
import { useStore } from '../../src/store';
import { useCommunityResource } from '../../src/community-api';
import { marketplaceApi } from '../../src/marketplace-api';
import { MarketplaceUsageConsent } from '../../src/marketplace-ui';
import { DeckCover } from '../../src/deck-cover';
import { FormScreen, LinkRow, Section, StatusRows, ValueRow } from '../../src/form';

export default function MarketplaceDownloads() {
  const { data } = useStore();
  const result = useCommunityResource('marketplace-downloads', marketplaceApi.downloads);
  async function contribution(listingId: string, enabled: boolean) {
    const changed = await result.run(listingId, (ownerId) =>
      marketplaceApi.usage(ownerId, listingId, enabled),
    );
    if (changed) await result.refresh();
  }
  return (
    <FormScreen title="Downloads" refresh={result.refresh}>
      <StatusRows
        loading={result.loading}
        error={result.error}
        retry={() => void result.refresh()}
      />
      {result.data?.downloads.map((copy) => {
        const deck = data.decks.find((item) => item.id === copy.deckId);
        return (
          <React.Fragment key={copy.listingId}>
            <Section>
              {deck ? (
                <LinkRow
                  title={deck.name}
                  value={'v' + copy.version}
                  media={<DeckCover deck={deck} width={36} />}
                  label={'Open your copy of ' + deck.name}
                  onPress={() => router.push({ pathname: '/decks/[id]', params: { id: deck.id } })}
                />
              ) : (
                <ValueRow title="Previously downloaded deck" value="Not on this device" />
              )}
            </Section>
            <MarketplaceUsageConsent
              enabled={copy.contributeUsage}
              disabled={!!result.busy}
              onChange={(enabled) => void contribution(copy.listingId, enabled)}
            />
          </React.Fragment>
        );
      })}
      <Section
        title={result.data?.downloads.length === 0 ? 'No downloads yet' : undefined}
        footer="Manage aggregate practice contribution here, even if a publication is removed or you delete your local copy. Contribution starts off for every download."
      />
    </FormScreen>
  );
}
