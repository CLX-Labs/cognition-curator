import React, { useState } from 'react';
import { Alert, Linking, Pressable, Switch, View } from 'react-native';
import { router } from 'expo-router';
import type { MarketplaceListing } from '@recollect/contracts';
import { DeckCover } from './deck-cover';
import { Icon } from './icon';
import { marketplaceApi } from './marketplace-api';
import { useCommunityResource } from './community-api';
import { Button, Field, Panel, RadioRow, Text, colors, reportError, s } from './ui';

export function MarketplaceFeedback({
  loading,
  error,
  retry,
}: {
  loading: boolean;
  error: string | null;
  retry(): void;
}) {
  if (error)
    return (
      <View style={{ gap: 8 }}>
        <Text accessibilityRole="alert" style={[s.body, { color: colors.danger }]}>
          {error}
        </Text>
        <Button title="Try again" variant="secondary" size="compact" onPress={retry} />
      </View>
    );
  return loading ? (
    <Text accessibilityLiveRegion="polite" style={s.caption}>
      Opening the marketplace…
    </Text>
  ) : null;
}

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
    <View style={{ gap: 6 }}>
      <View style={s.between}>
        <Text style={[s.label, { flex: 1 }]}>{title}</Text>
        <Switch
          accessibilityLabel={title}
          value={value}
          onValueChange={onChange}
          disabled={disabled}
          trackColor={{ false: colors.bar, true: colors.accent }}
        />
      </View>
      <Text style={s.caption}>{detail}</Text>
    </View>
  );
}

export function MarketplaceMetrics({ listing }: { listing: MarketplaceListing }) {
  const usage = listing.showUsageStats ? listing.usageStats : null;
  const recall =
    usage?.recallBand === 'mostly_remembered'
      ? 'Mostly remembered'
      : usage?.recallBand === 'mostly_not_sure'
        ? 'Mostly unsure'
        : 'Mixed recall';
  return (
    <View style={{ gap: 7 }}>
      {listing.showDownloadCount && listing.downloadCount !== null && (
        <Text style={s.caption}>
          {listing.downloadCount} {listing.downloadCount === 1 ? 'download' : 'downloads'}
        </Text>
      )}
      {!!usage && (
        <View style={{ gap: 3 }}>
          <Text style={s.caption}>Practice in the last 30 days</Text>
          <Text style={s.caption}>
            {usage.learnerBand} contributing learners · {usage.reviewBand} reviews
          </Text>
          <Text style={s.caption}>{recall}</Text>
        </View>
      )}
    </View>
  );
}

export function MarketplaceListingCard({ listing }: { listing: MarketplaceListing }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={'Preview ' + listing.deck.name}
      onPress={() => router.push({ pathname: '/marketplace/[id]', params: { id: listing.id } })}
      style={({ pressed }) => [
        s.listRow,
        { alignItems: 'flex-start', paddingVertical: 16 },
        pressed && s.pressed,
      ]}
    >
      <DeckCover deck={{ id: listing.id, ...listing.deck }} width={92} height={124} />
      <View style={{ flex: 1, gap: 5 }}>
        <Text style={s.rowTitle}>{listing.deck.name}</Text>
        <Text style={s.caption}>
          By {listing.publisher.name} · {listing.cardCount} cards
        </Text>
        {!!listing.deck.description && (
          <Text numberOfLines={2} style={s.caption}>
            {listing.deck.description}
          </Text>
        )}
        <MarketplaceMetrics listing={listing} />
        {!!listing.download && (
          <Text style={[s.caption, { color: colors.ink, fontWeight: '700' }]}>
            In your library, version {listing.download.version}
            {listing.download.version < listing.version ? ' · Newer publication available' : ''}
          </Text>
        )}
        {!listing.isPublished && <Text style={s.caption}>Unpublished · visible only to you</Text>}
      </View>
      <Icon name="forward" size={18} color={colors.faint} />
    </Pressable>
  );
}

export function MarketplaceGuidelines() {
  return (
    <Button
      title="Community guidelines"
      icon="external"
      variant="ghost"
      size="compact"
      onPress={() =>
        void Linking.openURL('https://recollect-ai.netlify.app/community-guidelines/').catch(
          reportError,
        )
      }
    />
  );
}

export function MarketplaceSafety({ listing }: { listing: MarketplaceListing }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<'inappropriate' | 'harassment' | 'spam' | 'other'>(
    'inappropriate',
  );
  const [details, setDetails] = useState('');
  const [sent, setSent] = useState(false);
  const action = useCommunityResource('marketplace-safety:' + listing.id, async () => true, false);
  const reasons = [
    ['inappropriate', 'Inappropriate content'],
    ['harassment', 'Harassment'],
    ['spam', 'Spam'],
    ['other', 'Something else'],
  ] as const;
  async function report() {
    const result = await action.run('report', (ownerId) =>
      marketplaceApi.report(ownerId, listing.id, {
        reason,
        ...(details.trim() ? { details: details.trim() } : {}),
      }),
    );
    if (result) {
      setSent(true);
      setOpen(false);
      setDetails('');
    }
  }
  function block() {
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
  return (
    <Panel>
      <Text style={s.sectionTitle}>Report or block</Text>
      {sent && (
        <Text accessibilityLiveRegion="polite" style={s.label}>
          Report received. Thank you for letting us know.
        </Text>
      )}
      <MarketplaceFeedback loading={false} error={action.error} retry={() => setOpen(true)} />
      {open ? (
        <>
          {reasons.map(([value, title]) => (
            <RadioRow
              key={value}
              title={title}
              selected={reason === value}
              disabled={!!action.busy}
              onPress={() => setReason(value)}
            />
          ))}
          <Field
            label="Anything else we should know?"
            hint="Optional. Avoid passwords or unrelated personal information."
            value={details}
            onChangeText={setDetails}
            multiline
            maxLength={2000}
            editable={!action.busy}
          />
          <Button
            title="Send report"
            size="compact"
            disabled={!!action.busy}
            loading={action.busy === 'report'}
            onPress={() => void report()}
          />
          <Button
            title="Cancel report"
            size="compact"
            variant="ghost"
            disabled={!!action.busy}
            onPress={() => setOpen(false)}
          />
        </>
      ) : (
        <Button
          title="Report this deck"
          variant="secondary"
          size="compact"
          disabled={!!action.busy}
          onPress={() => {
            setSent(false);
            setOpen(true);
          }}
        />
      )}
      <Button
        title={'Block ' + listing.publisher.name}
        variant="ghost"
        size="compact"
        disabled={!!action.busy}
        loading={action.busy === 'block'}
        onPress={block}
      />
      <MarketplaceGuidelines />
    </Panel>
  );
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
