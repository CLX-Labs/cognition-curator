import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import * as Linking from 'expo-linking';
import { useIsFocused } from 'expo-router/react-navigation';
import type { TokenSubscriptionProduct } from '../modules/recollect-billing';
import { ActionRow, FormScreen, Note, Section, Showcase, ValueRow, WebRow } from '../src/form';
import { PRIVACY_URL } from '../src/public-links';
import { fonts, Text } from '../src/ui';
import { useTokenWallet } from '../src/tokens-ui';
import { services } from '../src/services';
import { useStore } from '../src/store';
import { verifyTokenPurchase } from '../src/tokens';
import { useSharedStyles } from '../src/shared-styles';

export default function TokensScreen() {
  const s = useSharedStyles();
  const { wallet, loading, error, refresh } = useTokenWallet();
  if (!wallet?.enabled)
    return (
      <FormScreen title="Generation">
        <Section>
          <Note>
            {wallet
              ? 'AI card and deck generation is included. You can keep creating as usual.'
              : error
                ? 'Connect to check generation options.'
                : 'Checking generation options…'}
          </Note>
          {error && <ActionRow title="Try again" icon="sync" loading={loading} onPress={refresh} />}
        </Section>
      </FormScreen>
    );
  return (
    <FormScreen
      title="Tokens"
      right={[
        { label: 'Refresh balance', icon: 'sync', disabled: loading, onPress: () => refresh() },
      ]}
    >
      <Showcase>
        <View style={{ alignItems: 'center' }}>
          <Text
            allowFontScaling={false}
            style={{ fontFamily: fonts.poster, fontSize: 96, lineHeight: 98 }}
          >
            {wallet.available}
          </Text>
          <Text style={s.label}>{wallet.available === 1 ? 'token' : 'tokens'}</Text>
        </View>
      </Showcase>
      <Section
        footer={
          (wallet.reserved
            ? wallet.reserved + ' reserved for suggestions you’re reviewing. '
            : '') +
          (error ? 'Your balance could not refresh. Connect and try again. ' : '') +
          'One token pays for one accepted generation: a set of cards, or an answer you choose to use. Reviewing suggestions is free. So are failed and dismissed generations. Writing your own cards, editing them, and practicing never uses tokens.'
        }
      >
        <ValueRow title="Free this month" value={String(wallet.free)} />
        <ValueRow title="Purchased" value={String(wallet.paid)} />
        <ValueRow title="Earned" value={String(wallet.earned)} />
      </Section>
      {(services.subscriptions || wallet.subscription.active) && (
        <TokenSubscriptionPanel wallet={wallet} onChange={refresh} />
      )}
      <Section
        title="Free"
        footer="Your free plan includes ten tokens each calendar month. Unused free tokens reset at the start of the next month."
      >
        <ValueRow title="Each month" value="10" />
        <ValueRow
          title="Next reset"
          value={
            new Date(wallet.freeResetsAt).toLocaleDateString(undefined, {
              month: 'long',
              day: 'numeric',
              timeZone: 'UTC',
            }) + ' (UTC)'
          }
        />
      </Section>
      <Section
        title="Earned"
        footer="Earn a token when someone new downloads your Marketplace deck. One reward per person, per deck. Your own downloads and repeat downloads don’t count. Earned tokens stay yours until you use them. Sharing download counts or practice activity is optional and does not affect rewards."
      >
        <ValueRow title="Each new download" value="1" />
      </Section>
    </FormScreen>
  );
}

function TokenSubscriptionPanel({
  wallet,
  onChange,
}: {
  wallet: ReturnType<typeof useTokenWallet>['wallet'];
  onChange(): void;
}) {
  const { repository } = useStore();
  const owner = repository?.ownerId;
  const focused = useIsFocused();
  const liveOwner = useRef(owner);
  liveOwner.current = owner;
  const [product, setProduct] = useState<TokenSubscriptionProduct | null>(null);
  const [nativeAvailable, setNativeAvailable] = useState(false);
  const [purchasesAllowed, setPurchasesAllowed] = useState(false);
  const [storeRevision, setStoreRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const inFlight = useRef(false);
  const epoch = useRef(0);
  const enabled = Boolean(wallet?.enabled && wallet.billing.available);
  useEffect(() => {
    const scope = ++epoch.current;
    setProduct(null);
    setNativeAvailable(false);
    setPurchasesAllowed(false);
    setMessage(null);
    setBusy(false);
    inFlight.current = false;
    if (!owner || !enabled || !focused) return;
    void (async () => {
      const native = await import('../modules/recollect-billing');
      if (scope !== epoch.current || !native.isTokenBillingNativeAvailable()) return;
      setNativeAvailable(true);
      const [allowed, next] = await Promise.all([
        native.canPurchaseTokens(),
        native.getTokenSubscriptionProduct(),
      ]);
      if (scope === epoch.current) {
        setPurchasesAllowed(allowed);
        if (next?.productId === wallet?.billing.productId) setProduct(next);
      }
    })().catch(() => {
      if (scope === epoch.current)
        setMessage('The App Store could not load this subscription. Try again shortly.');
    });
    return () => {
      ++epoch.current;
    };
  }, [owner, enabled, focused, wallet?.billing.productId, storeRevision]);

  async function run(restore: boolean) {
    if (
      !owner ||
      !enabled ||
      !nativeAvailable ||
      (!restore && (!product || !purchasesAllowed)) ||
      inFlight.current
    )
      return;
    const account = owner;
    const scope = epoch.current;
    const current = () => scope === epoch.current && liveOwner.current === account;
    inFlight.current = true;
    setBusy(true);
    setMessage(null);
    try {
      const billing = await import('../src/token-purchases');
      const deliver = (signed: string) => verifyTokenPurchase(account, signed);
      if (restore) {
        const restored = await billing.restoreGenerationTokens(account, deliver, current);
        if (current())
          setMessage(
            restored.otherAccount
              ? 'Some purchases belong to another Recollect account. Sign in to that account to restore them.'
              : restored.restored
                ? 'Your purchases are restored. Each monthly payment is credited once.'
                : 'No purchases were found for this account.',
          );
      } else {
        const result = await billing.purchaseGenerationTokens(account, deliver, current);
        if (current())
          setMessage(
            result === 'purchased'
              ? 'Your tokens are ready.'
              : result === 'pending'
                ? 'Apple is processing this purchase. Your tokens will appear after it is approved.'
                : null,
          );
      }
      if (current()) onChange();
    } catch (cause) {
      if (current())
        setMessage(
          cause instanceof Error
            ? cause.message
            : 'The purchase could not finish. Restore purchases to try again.',
        );
    } finally {
      if (current()) {
        setBusy(false);
        inFlight.current = false;
      }
    }
  }
  const active = wallet?.subscription.active;
  return (
    <Section
      title={active ? 'Your subscription' : '100 tokens a month'}
      footer={
        '100 tokens each month with a subscription. Purchased tokens roll over, even if you cancel. The paid allowance replaces the ten-token free allowance.' +
        (active
          ? ' Your subscription is active. Monthly tokens arrive when Apple confirms each payment.'
          : product
            ? ' Auto-renews monthly until canceled. Manage or cancel in your Apple account settings.'
            : '')
      }
    >
      {active ? (
        <ActionRow
          title="Manage subscription"
          icon="external"
          onPress={() => void Linking.openURL('https://apps.apple.com/account/subscriptions')}
        />
      ) : product ? (
        <>
          <ValueRow title="100 tokens" value={product.displayPrice + ' / month'} />
          {!purchasesAllowed && (
            <Note tone="quiet">
              Purchases are disabled on this device. You can still restore previous purchases.
            </Note>
          )}
          <ActionRow
            title={'Subscribe · ' + product.displayPrice + ' / month'}
            strong
            disabled={!purchasesAllowed}
            loading={busy}
            onPress={() => void run(false)}
          />
        </>
      ) : (
        <Note tone="quiet">
          {enabled
            ? 'This subscription is not available in this version or storefront.'
            : 'Subscriptions aren’t available yet.'}
        </Note>
      )}
      {enabled && nativeAvailable && (
        <>
          <ActionRow title="Restore purchases" loading={busy} onPress={() => void run(true)} />
          {!product && !active && (
            <ActionRow
              title="Retry App Store"
              disabled={busy}
              onPress={() => setStoreRevision((value) => value + 1)}
            />
          )}
        </>
      )}
      {message && <Note>{message}</Note>}
      <WebRow title="Privacy" url={PRIVACY_URL} />
      <WebRow
        title="Terms"
        url="https://www.apple.com/legal/internet-services/itunes/dev/stdeula/"
      />
    </Section>
  );
}
